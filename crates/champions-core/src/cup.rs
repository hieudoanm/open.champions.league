//! Single-elimination cup — 128 clubs, tennis-style seeded bracket,
//! seven rounds (R128 … Final). Knockout rounds are two-legged ties
//! (home and away); the final is a single match at a neutral venue. A
//! finalist therefore plays exactly 13 matches: 2 × 6 rounds + the final.
//!
//! Conventions (after UEFA / open.fifa.world.cup): the better seed plays
//! the second leg at home; level aggregates are decided by extra time
//! then penalties in the second leg (no away-goals rule).

use anyhow::bail;
use serde::{Deserialize, Serialize};

use crate::matchsim::expected_goals;
use crate::rng::Rng;
use crate::types::Club;

pub const CUP_CLUBS: usize = 128;
pub const CUP_ROUNDS: usize = 7;
/// Matches per round: 128+64+32+16+8+4+1 = 253.
pub const ROUND_MATCHES: [usize; CUP_ROUNDS] = [128, 64, 32, 16, 8, 4, 1];
pub const CUP_MATCHES_TOTAL: usize = 253;

const ROUND_NAMES: [&str; CUP_ROUNDS] = [
    "Round of 128",
    "Round of 64",
    "Round of 32",
    "Round of 16",
    "Quarter-finals",
    "Semi-finals",
    "Final",
];

/// Recursive tennis-style seeding positions: seeds are placed so that, if
/// the bracket goes to form, seed k meets seed (2^n + 1 − k) as late as
/// possible. `[1, 2]` → `[1, 4, 2, 3]` → `[1, 8, 4, 5, 2, 7, 3, 6]` …
pub fn seeded_positions(size: usize) -> Vec<usize> {
    assert!(size >= 2 && size.is_power_of_two());
    let mut positions = vec![1usize, 2];
    while positions.len() < size {
        let complement = positions.len() * 2 + 1;
        positions = positions
            .iter()
            .flat_map(|&s| [s, complement - s])
            .collect();
    }
    positions
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DecidedBy {
    Regulation,
    ExtraTime,
    Penalties,
}

/// One leg of a cup tie (the final is a single leg). `home`/`away` are
/// club indexes into `Cup::clubs` — `None` while TBD. Extra-time goals
/// are already included in `home_goals`/`away_goals`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CupMatch {
    pub home: Option<usize>,
    pub away: Option<usize>,
    /// 1 = first leg, 2 = second leg, 0 = single-match final.
    pub leg: u8,
    pub home_goals: Option<u16>,
    pub away_goals: Option<u16>,
    pub et_home: Option<u16>,
    pub et_away: Option<u16>,
    pub pen_home: Option<u16>,
    pub pen_away: Option<u16>,
    pub decided_by: Option<DecidedBy>,
    pub neutral: bool,
}

impl CupMatch {
    fn empty(leg: u8, neutral: bool) -> Self {
        Self {
            home: None,
            away: None,
            leg,
            home_goals: None,
            away_goals: None,
            et_home: None,
            et_away: None,
            pen_home: None,
            pen_away: None,
            decided_by: None,
            neutral,
        }
    }

    pub fn is_played(&self) -> bool {
        self.home_goals.is_some() && self.away_goals.is_some()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CupRound {
    pub number: u32,
    pub name: String,
    /// Flat list of legs. In rounds 1–5, matches `2t`/`2t+1` are the two
    /// legs of tie `t`; the final round has a single match.
    pub matches: Vec<CupMatch>,
}

/// The whole cup: clubs are stored in seed order — index 0 is seed 1, the
/// highest-rated club.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Cup {
    pub clubs: Vec<Club>,
    pub seed: u64,
    pub rounds: Vec<CupRound>,
}

fn is_final(round: usize) -> bool {
    round == CUP_ROUNDS - 1
}

impl Cup {
    /// Build a fresh bracket. `clubs` must be exactly 64 entries in seed
    /// order (best first).
    pub fn new(clubs: Vec<Club>, seed: u64) -> anyhow::Result<Self> {
        if clubs.len() != CUP_CLUBS {
            bail!(
                "cup requires exactly {CUP_CLUBS} clubs, got {}",
                clubs.len()
            );
        }
        let mut rounds = Vec::with_capacity(CUP_ROUNDS);
        for r in 0..CUP_ROUNDS {
            let count = ROUND_MATCHES[r];
            let matches = if is_final(r) {
                vec![CupMatch::empty(0, true)]
            } else {
                (0..count)
                    .map(|i| CupMatch::empty(if i % 2 == 0 { 1 } else { 2 }, false))
                    .collect()
            };
            rounds.push(CupRound {
                number: r as u32 + 1,
                name: ROUND_NAMES[r].to_string(),
                matches,
            });
        }
        // Round-1 ties from the seeded bracket positions.
        let positions = seeded_positions(CUP_CLUBS);
        for t in 0..64 {
            let seed_a = positions[2 * t] - 1; // club index
            let seed_b = positions[2 * t + 1] - 1;
            orient_tie(&mut rounds[0], t, seed_a, seed_b);
        }
        Ok(Self {
            clubs,
            seed,
            rounds,
        })
    }

    pub fn to_json(&self) -> anyhow::Result<String> {
        Ok(serde_json::to_string(self)?)
    }

    pub fn from_json(json: &str) -> anyhow::Result<Self> {
        Ok(serde_json::from_str(json)?)
    }

    /// Per-leg deterministic RNG — independent of simulation order, so
    /// re-running the bracket is reproducible.
    fn match_rng(&self, round: usize, m: usize) -> Rng {
        let mix = (round as u64)
            .wrapping_mul(0x9E37_79B9_7F4A_7C15)
            .wrapping_add(m as u64)
            .wrapping_mul(0xBF58_476D_1CE4_E5B9);
        Rng::new(self.seed ^ mix)
    }

    /// The two leg indexes of tie `t` in `round` — `(first, second)`;
    /// the final has a single leg at index 0.
    fn tie_legs(round: usize, t: usize) -> (usize, Option<usize>) {
        if is_final(round) {
            (0, None)
        } else {
            (2 * t, Some(2 * t + 1))
        }
    }

    fn tie_count(round: usize) -> usize {
        if is_final(round) {
            1
        } else {
            ROUND_MATCHES[round] / 2
        }
    }

    /// Participants of a tie (the two club indexes, unordered).
    fn tie_participants(&self, round: usize, t: usize) -> Option<(usize, usize)> {
        let (l1, _) = Self::tie_legs(round, t);
        let m = &self.rounds[round].matches[l1];
        // Before orientation the two slots live in leg 1's home/away.
        match (m.home, m.away) {
            (Some(a), Some(b)) => Some((a, b)),
            _ => {
                // After orientation leg 1 has the same two clubs (reordered).
                let (l1, l2) = Self::tie_legs(round, t);
                let first = &self.rounds[round].matches[l1];
                match (first.home, first.away, l2) {
                    (Some(h), Some(a), _) => Some((h, a)),
                    _ => None,
                }
            }
        }
    }

    /// Winner of a tie, once decided. Aggregate across both legs; penalty
    /// winner when the shootout was needed. `None` while incomplete.
    pub fn tie_winner(&self, round: usize, t: usize) -> Option<usize> {
        if round >= self.rounds.len() || t >= Self::tie_count(round) {
            return None;
        }
        let (l1, l2) = Self::tie_legs(round, t);
        let first = &self.rounds[round].matches[l1];
        let second = l2.map(|i| &self.rounds[round].matches[i]);
        let decider = second.unwrap_or(first);
        if !first.is_played() || !decider.is_played() {
            return None;
        }
        // Penalties settle it directly.
        if let (Some(ph), Some(pa)) = (decider.pen_home, decider.pen_away) {
            return Some(if ph > pa {
                decider.home?
            } else {
                decider.away?
            });
        }
        // Aggregate goals per club index.
        let mut goals: std::collections::HashMap<usize, u32> = std::collections::HashMap::new();
        for leg in [Some(first), second].into_iter().flatten() {
            *goals.entry(leg.home?).or_default() += leg.home_goals? as u32;
            *goals.entry(leg.away?).or_default() += leg.away_goals? as u32;
        }
        let (a, b) = self.tie_participants(round, t)?;
        let ga = goals.get(&a).copied().unwrap_or(0);
        let gb = goals.get(&b).copied().unwrap_or(0);
        if ga == gb {
            return None; // level but unplayed decider — shouldn't happen
        }
        Some(if ga > gb { a } else { b })
    }

    /// Simulate one unplayed leg. No-op if already played or TBD.
    pub fn simulate_match(&mut self, round: usize, m: usize) -> anyhow::Result<()> {
        if round >= self.rounds.len() || m >= self.rounds[round].matches.len() {
            bail!("no match {m} in round {}", round + 1);
        }
        let (home, away, neutral, leg) = {
            let mat = &self.rounds[round].matches[m];
            if mat.is_played() {
                return Ok(());
            }
            match (mat.home, mat.away) {
                (Some(h), Some(a)) => (h, a, mat.neutral, mat.leg),
                _ => bail!("round {} match {m} participants not decided yet", round + 1),
            }
        };
        let mut rng = self.match_rng(round, m);
        let sc = simulate_regulation(&self.clubs[home], &self.clubs[away], neutral, &mut rng);
        apply_scoreline(&mut self.rounds[round].matches[m], &sc);

        // Second leg / final: if the tie is level on aggregate, decide it.
        if leg != 1 {
            self.maybe_decide_tie(round, m)?;
        }
        self.recompute();
        Ok(())
    }

    /// After the deciding leg is played, check the aggregate and add
    /// extra time / penalties when level.
    fn maybe_decide_tie(&mut self, round: usize, m: usize) -> anyhow::Result<()> {
        let t = if is_final(round) { 0 } else { m / 2 };
        if self.tie_winner(round, t).is_some() {
            return Ok(()); // decisive in regulation
        }
        let (l1, l2) = Self::tie_legs(round, t);
        let decider_idx = l2.unwrap_or(l1);
        if m != decider_idx {
            return Ok(());
        }
        let first = &self.rounds[round].matches[l1];
        if !first.is_played() {
            // First leg unplayed — can't evaluate the aggregate yet.
            return Ok(());
        }
        // Both legs played and level: extend the decider with ET/pens.
        let (home, away, neutral) = {
            let d = &self.rounds[round].matches[decider_idx];
            (d.home.unwrap(), d.away.unwrap(), d.neutral)
        };
        let mut rng = self.match_rng(round, decider_idx);
        // Re-seed deep into the stream so ET goals differ from regulation.
        for _ in 0..8 {
            rng.next_u64();
        }
        let (lh, la) = lambdas(&self.clubs[home], &self.clubs[away], neutral);
        let extra = finish_drawn(&self.clubs[home], &self.clubs[away], lh, la, &mut rng);
        let d = &mut self.rounds[round].matches[decider_idx];
        d.home_goals = Some(d.home_goals.unwrap() + extra.et_home);
        d.away_goals = Some(d.away_goals.unwrap() + extra.et_away);
        d.et_home = Some(extra.et_home);
        d.et_away = Some(extra.et_away);
        d.pen_home = extra.pen_home;
        d.pen_away = extra.pen_away;
        d.decided_by = Some(extra.decided_by);
        Ok(())
    }

    /// Record a manual scoreline for one leg. If the deciding leg leaves
    /// the aggregate level, the tie is auto-decided by simulated extra
    /// time / penalties (cup ties cannot end level).
    pub fn record_result(
        &mut self,
        round: usize,
        m: usize,
        home_goals: u16,
        away_goals: u16,
    ) -> anyhow::Result<()> {
        if round >= self.rounds.len() || m >= self.rounds[round].matches.len() {
            bail!("no match {m} in round {}", round + 1);
        }
        {
            let mat = &self.rounds[round].matches[m];
            if mat.home.is_none() || mat.away.is_none() {
                bail!("round {} match {m} participants not decided yet", round + 1);
            }
        }
        let leg = self.rounds[round].matches[m].leg;
        {
            let mat = &mut self.rounds[round].matches[m];
            mat.home_goals = Some(home_goals);
            mat.away_goals = Some(away_goals);
            mat.et_home = None;
            mat.et_away = None;
            mat.pen_home = None;
            mat.pen_away = None;
            mat.decided_by = Some(DecidedBy::Regulation);
        }
        if leg != 1 {
            self.maybe_decide_tie(round, m)?;
        }
        self.recompute();
        Ok(())
    }

    /// Simulate every unplayed leg in `round`. Returns count simulated.
    pub fn simulate_round(&mut self, round: usize) -> anyhow::Result<usize> {
        if round >= self.rounds.len() {
            bail!("no round {}", round + 1);
        }
        let count = self.rounds[round].matches.len();
        let mut done = 0;
        for m in 0..count {
            if !self.rounds[round].matches[m].is_played()
                && self.rounds[round].matches[m].home.is_some()
            {
                self.simulate_match(round, m)?;
                done += 1;
            }
        }
        Ok(done)
    }

    /// Recompute bracket propagation from scratch: clear all participants
    /// downstream of round 1 and re-advance every tie winner in order.
    fn recompute(&mut self) {
        for r in 1..self.rounds.len() {
            for mat in &mut self.rounds[r].matches {
                mat.home = None;
                mat.away = None;
            }
        }
        for r in 0..self.rounds.len() - 1 {
            for t in 0..Self::tie_count(r) {
                let Some(winner) = self.tie_winner(r, t) else {
                    continue;
                };
                let target = t / 2;
                let (l1, _) = Self::tie_legs(r + 1, target);
                // Slot A/B live in leg 1 until orientation.
                let slot_a = self.rounds[r + 1].matches[l1].home;
                let slot_b = self.rounds[r + 1].matches[l1].away;
                // Already-oriented ties have both legs populated — detect a
                // full tie by checking the second leg too.
                if slot_a.is_some() && slot_b.is_some() {
                    continue;
                }
                if slot_a.is_none() {
                    self.rounds[r + 1].matches[l1].home = Some(winner);
                } else if slot_a != Some(winner) {
                    self.rounds[r + 1].matches[l1].away = Some(winner);
                } else {
                    continue;
                }
                // Orient once both participants are present.
                let (l1, l2) = Self::tie_legs(r + 1, target);
                let a = self.rounds[r + 1].matches[l1].home;
                let b = self.rounds[r + 1].matches[l1].away;
                if let (Some(x), Some(y)) = (a, b) {
                    orient_tie(&mut self.rounds[r + 1], target, x, y);
                    let _ = l2;
                }
            }
        }
    }

    pub fn complete(&self) -> bool {
        self.rounds
            .last()
            .map(|r| r.matches.iter().all(|m| m.is_played()))
            .unwrap_or(false)
    }

    pub fn champion(&self) -> Option<usize> {
        if !self.complete() {
            return None;
        }
        self.tie_winner(CUP_ROUNDS - 1, 0)
    }

    /// First round with any unplayed leg (0-based), if any.
    pub fn current_round(&self) -> Option<usize> {
        (0..self.rounds.len()).find(|&r| {
            self.rounds[r]
                .matches
                .iter()
                .any(|m| !m.is_played() && m.home.is_some())
        })
    }
}

/// Orient both legs of a tie: the worse seed (larger club index) hosts
/// leg 1, the better seed hosts leg 2. The neutral final keeps slot order.
fn orient_tie(round: &mut CupRound, t: usize, a: usize, b: usize) {
    if round.matches.len() == 1 {
        // Final: single neutral leg.
        round.matches[0].home = Some(a);
        round.matches[0].away = Some(b);
        return;
    }
    let worse = a.max(b);
    let better = a.min(b);
    let (l1, l2) = (2 * t, 2 * t + 1);
    round.matches[l1].home = Some(worse);
    round.matches[l1].away = Some(better);
    round.matches[l2].home = Some(better);
    round.matches[l2].away = Some(worse);
}

struct Scoreline {
    home_goals: u16,
    away_goals: u16,
}

fn apply_scoreline(mat: &mut CupMatch, sc: &Scoreline) {
    mat.home_goals = Some(sc.home_goals);
    mat.away_goals = Some(sc.away_goals);
    mat.et_home = None;
    mat.et_away = None;
    mat.pen_home = None;
    mat.pen_away = None;
    mat.decided_by = Some(DecidedBy::Regulation);
}

/// Regulation-only simulation — draws are fine in legs.
fn simulate_regulation(home: &Club, away: &Club, neutral: bool, rng: &mut Rng) -> Scoreline {
    let (lh, la) = lambdas(home, away, neutral);
    Scoreline {
        home_goals: rng.poisson(lh).min(12) as u16,
        away_goals: rng.poisson(la).min(12) as u16,
    }
}

struct Tiebreak {
    et_home: u16,
    et_away: u16,
    pen_home: Option<u16>,
    pen_away: Option<u16>,
    decided_by: DecidedBy,
}

/// Extra time at reduced intensity, then a shootout with a small rating
/// edge — used when a tie is level on aggregate after the deciding leg.
fn finish_drawn(home: &Club, away: &Club, lh: f64, la: f64, rng: &mut Rng) -> Tiebreak {
    let et_h = rng.poisson(lh * 0.34).min(6) as u16;
    let et_a = rng.poisson(la * 0.34).min(6) as u16;
    if et_h != et_a {
        return Tiebreak {
            et_home: et_h,
            et_away: et_a,
            pen_home: None,
            pen_away: None,
            decided_by: DecidedBy::ExtraTime,
        };
    }
    let edge_home = (0.73 + (home.attack - away.defence) / 400.0).clamp(0.66, 0.8);
    let edge_away = (0.73 + (away.attack - home.defence) / 400.0).clamp(0.66, 0.8);
    let mut ph = 0u16;
    let mut pa = 0u16;
    for kick in 0..5 {
        if rng.gen_f64() < edge_home {
            ph += 1;
        }
        if rng.gen_f64() < edge_away {
            pa += 1;
        }
        let remaining = 4 - kick;
        if ph > pa + remaining + 1 || pa > ph + remaining + 1 {
            break;
        }
    }
    while ph == pa {
        if rng.gen_f64() < edge_home {
            ph += 1;
        }
        if rng.gen_f64() < edge_away {
            pa += 1;
        }
    }
    Tiebreak {
        et_home: 0,
        et_away: 0,
        pen_home: Some(ph),
        pen_away: Some(pa),
        decided_by: DecidedBy::Penalties,
    }
}

/// Expected-goals pair — venue multiplier only when not neutral.
fn lambdas(home: &Club, away: &Club, neutral: bool) -> (f64, f64) {
    if neutral {
        (
            crate::matchsim::expected_goals_neutral(home, away),
            crate::matchsim::expected_goals_neutral(away, home),
        )
    } else {
        (
            expected_goals(home, away, true),
            expected_goals(away, home, false),
        )
    }
}

/// Summary for the UI header.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CupInfo {
    pub seed: u64,
    pub rounds_total: usize,
    pub matches_played: usize,
    pub matches_total: usize,
    pub current_round: Option<usize>,
    pub complete: bool,
    pub champion: Option<String>,
}

impl Cup {
    pub fn info(&self) -> CupInfo {
        let played = self
            .rounds
            .iter()
            .flat_map(|r| &r.matches)
            .filter(|m| m.is_played())
            .count();
        CupInfo {
            seed: self.seed,
            rounds_total: self.rounds.len(),
            matches_played: played,
            matches_total: CUP_MATCHES_TOTAL,
            current_round: self.current_round(),
            complete: self.complete(),
            champion: self.champion().map(|c| self.clubs[c].name.clone()),
        }
    }
}
