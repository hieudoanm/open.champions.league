//! Tournament lifecycle: creation, round generation, result recording,
//! simulation and queries. All state lives in the serializable
//! `Tournament` struct.

use crate::matchsim;
use crate::pairing;
use crate::rng::Rng;
use crate::standings::{compute_standings, Standing};
use crate::stats::{compute_stats, TournamentStats};
use crate::types::{Club, Round, TeamState, Tournament};
use anyhow::{bail, Context, Result};

/// Number of clubs in the competition (spec: 32).
pub const CLUB_COUNT: usize = 32;
/// Rounds in the competition (spec: 15).
pub const ROUNDS: u32 = 15;

impl Tournament {
    /// Create a tournament from exactly `CLUB_COUNT` clubs.
    pub fn new(clubs: Vec<Club>, seed: u64) -> Result<Self> {
        Self::with_rounds(clubs, seed, ROUNDS)
    }

    /// Create a tournament with a custom number of Swiss rounds (the
    /// home/away quota becomes `ceil(R/2)` home, `floor(R/2)` away).
    pub fn with_rounds(clubs: Vec<Club>, seed: u64, rounds: u32) -> Result<Self> {
        if rounds < 2 {
            bail!("a tournament needs at least 2 rounds, got {rounds}");
        }
        if clubs.len() != CLUB_COUNT {
            bail!(
                "Champions League requires exactly {} clubs, got {}",
                CLUB_COUNT,
                clubs.len()
            );
        }
        let mut ids = std::collections::HashSet::new();
        for c in &clubs {
            if !ids.insert(c.id.as_str()) {
                bail!("duplicate club id: {}", c.id);
            }
        }
        Ok(Self {
            name: "UEFA Champions League".to_string(),
            seed,
            clubs,
            teams: vec![TeamState::new(); CLUB_COUNT],
            rounds: Vec::new(),
            rounds_total: rounds,
            rng_state: seed,
        })
    }

    /// Current (last, possibly incomplete) round.
    pub fn current_round(&self) -> Option<&Round> {
        self.rounds.last()
    }

    /// Current round mutably.
    pub fn current_round_mut(&mut self) -> Option<&mut Round> {
        self.rounds.last_mut()
    }

    /// 1-based number of the next round to be generated.
    pub fn next_round_number(&self) -> u32 {
        self.rounds.len() as u32 + 1
    }

    pub fn is_complete(&self) -> bool {
        self.rounds.len() as u32 == self.rounds_total
            && self.rounds.last().map(Round::is_complete).unwrap_or(false)
    }

    /// Generate fixtures for the next round (Swiss pairing after round 1).
    pub fn generate_round(&mut self) -> Result<()> {
        if self.is_complete() {
            bail!("tournament already complete");
        }
        if let Some(last) = self.rounds.last() {
            if !last.is_complete() {
                bail!("round {} is not complete", last.number);
            }
        }
        if self.rounds.len() as u32 >= self.rounds_total {
            bail!("all {} rounds generated", self.rounds_total);
        }

        // Snapshot float history before pairing so cost sees pre-round state.
        let pairs = pairing::pair_round(self);
        let mut matches = pairing::build_round_matches(self, &pairs)?;

        // Track which teams crossed a score-group boundary (floats).
        let points: Vec<f64> = self.teams.iter().map(|s| s.points).collect();
        for m in &mut matches {
            m.floated = (points[m.home] - points[m.away]).abs() >= 0.5;
            if m.floated {
                self.teams[m.home].floats += 1;
                self.teams[m.away].floats += 1;
            }
        }

        let number = self.rounds.len() as u32 + 1;
        self.rounds.push(Round { number, matches });
        Ok(())
    }

    /// Record a manual result. `round`/`m` are 0-based indexes into
    /// `rounds`/`matches`.
    pub fn record_result(
        &mut self,
        round: usize,
        m: usize,
        home_goals: u16,
        away_goals: u16,
    ) -> Result<()> {
        if round >= self.rounds.len() {
            bail!("round {} does not exist", round + 1);
        }
        if m >= self.rounds[round].matches.len() {
            bail!("match {} does not exist in round {}", m + 1, round + 1);
        }
        if home_goals > 20 || away_goals > 20 {
            bail!("implausible scoreline");
        }
        let mv = &mut self.rounds[round].matches[m];
        if mv.is_played() {
            bail!("match already has a result");
        }
        mv.home_goals = Some(home_goals);
        mv.away_goals = Some(away_goals);

        let (h, a) = (mv.home, mv.away);
        let res = crate::types::MatchResult::from_scoreline(home_goals, away_goals, true);
        for (club, is_home, opp) in [(h, true, a), (a, false, h)] {
            let team = &mut self.teams[club];
            team.points += res.points_for(is_home);
            team.played += 1;
            team.gf += if is_home { home_goals } else { away_goals };
            team.ga += if is_home { away_goals } else { home_goals };
            let pts = res.points_for(is_home);
            if pts == 1.0 {
                team.wins += 1;
            } else if pts == 0.5 {
                team.draws += 1;
            } else {
                team.losses += 1;
            }
            team.opponents.push(opp);
            team.venues.push(is_home);
        }
        Ok(())
    }

    /// Simulate one match in the current round.
    pub fn simulate_match(&mut self, round: usize, m: usize) -> Result<(u16, u16)> {
        let (h, a) = {
            let mv = self
                .rounds
                .get(round)
                .and_then(|r| r.matches.get(m))
                .context("match not found")?;
            if mv.is_played() {
                bail!("match already played");
            }
            (mv.home, mv.away)
        };
        let mut rng = Rng::new(self.rng_state);
        let (hg, ag) = matchsim::simulate_scoreline(&self.clubs[h], &self.clubs[a], &mut rng);
        self.rng_state = rng.next_u64();
        self.record_result(round, m, hg, ag)?;
        Ok((hg, ag))
    }

    /// Simulate every unplayed match in the current (last) round.
    pub fn simulate_round(&mut self) -> Result<usize> {
        let last = self
            .rounds
            .len()
            .checked_sub(1)
            .context("no rounds generated yet")?;
        let count = self.rounds[last].matches.len();
        let mut done = 0;
        for m in 0..count {
            if !self.rounds[last].matches[m].is_played() {
                self.simulate_match(last, m)?;
                done += 1;
            }
        }
        Ok(done)
    }

    /// Ordered standings (Swiss points + Buchholz tiebreakers).
    pub fn standings(&self) -> Vec<Standing> {
        compute_standings(self)
    }

    /// Aggregate tournament statistics.
    pub fn stats(&self) -> TournamentStats {
        compute_stats(self)
    }

    /// Serialize to JSON for save/load.
    pub fn to_json(&self) -> Result<String> {
        serde_json::to_string(self).context("serialize tournament")
    }

    /// Restore from JSON produced by `to_json`.
    pub fn from_json(json: &str) -> Result<Self> {
        let t: Tournament = serde_json::from_str(json).context("deserialize tournament")?;
        if t.clubs.len() != CLUB_COUNT || t.teams.len() != CLUB_COUNT {
            bail!("invalid tournament state");
        }
        Ok(t)
    }
}

/// Convenience: build a tournament from `count` clubs sampled out of `pool`.
pub fn sample_tournament(pool: &[Club], seed: u64) -> Result<Tournament> {
    let mut rng = Rng::new(seed);
    let clubs = crate::clubs::sample_clubs(pool, CLUB_COUNT, &mut rng);
    Tournament::new(clubs, seed)
}
