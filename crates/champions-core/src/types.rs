use serde::{Deserialize, Serialize};

/// A football club competing in the tournament.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Club {
    /// Stable slug identifier (e.g. `real-madrid`).
    pub id: String,
    pub name: String,
    pub country: String,
    /// UEFA club coefficient — used for the round-1 draw and the final
    /// tiebreak only; never for Swiss pairing after round 1.
    pub coefficient: f64,
    /// Attacking rating, roughly 0–100.
    pub attack: f64,
    /// Defensive rating, roughly 0–100.
    pub defence: f64,
}

/// Per-team tournament state. All indexes refer to `Tournament::clubs`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TeamState {
    pub points: f64,
    pub played: u16,
    pub wins: u16,
    pub draws: u16,
    pub losses: u16,
    pub gf: u16,
    pub ga: u16,
    /// Club indexes faced so far, in play order.
    pub opponents: Vec<usize>,
    /// Venue per played match, parallel to `opponents`; `true` = home.
    pub venues: Vec<bool>,
    /// Times this team was floated into an adjacent score group.
    pub floats: u16,
}

impl TeamState {
    pub fn new() -> Self {
        Self {
            points: 0.0,
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            gf: 0,
            ga: 0,
            opponents: Vec::new(),
            venues: Vec::new(),
            floats: 0,
        }
    }

    pub fn home_matches(&self) -> u16 {
        self.venues.iter().filter(|&&v| v).count() as u16
    }

    pub fn away_matches(&self) -> u16 {
        self.venues.iter().filter(|&&v| !v).count() as u16
    }

    pub fn goal_difference(&self) -> i32 {
        self.gf as i32 - self.ga as i32
    }

    /// Last venue played, if any (`true` = home).
    pub fn last_venue(&self) -> Option<bool> {
        self.venues.last().copied()
    }
}

impl Default for TeamState {
    fn default() -> Self {
        Self::new()
    }
}

/// One fixture inside a round.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Match {
    /// Club index of the home team.
    pub home: usize,
    /// Club index of the away team.
    pub away: usize,
    pub home_goals: Option<u16>,
    pub away_goals: Option<u16>,
    /// True when both clubs entered the round on identical points.
    pub same_group: bool,
    /// True when the pairing crosses a score-group boundary (a float).
    pub floated: bool,
}

impl Match {
    pub fn is_played(&self) -> bool {
        self.home_goals.is_some() && self.away_goals.is_some()
    }

    pub fn result(&self) -> Option<MatchResult> {
        match (self.home_goals, self.away_goals) {
            (Some(h), Some(a)) => Some(MatchResult::from_scoreline(h, a, true)),
            _ => None,
        }
    }
}

/// Outcome of a played match from one club's perspective is derived via
/// `MatchResult::points_for(home)`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum MatchResult {
    HomeWin,
    Draw,
    AwayWin,
}

impl MatchResult {
    pub fn from_scoreline(home_goals: u16, away_goals: u16, _home_perspective: bool) -> Self {
        if home_goals > away_goals {
            Self::HomeWin
        } else if home_goals < away_goals {
            Self::AwayWin
        } else {
            Self::Draw
        }
    }

    /// Swiss points for the named side.
    pub fn points_for(self, is_home: bool) -> f64 {
        match (self, is_home) {
            (Self::HomeWin, true) | (Self::AwayWin, false) => 1.0,
            (Self::Draw, _) => 0.5,
            _ => 0.0,
        }
    }
}

/// A round of fixtures (16 matches for 32 clubs).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Round {
    /// 1-based round number.
    pub number: u32,
    pub matches: Vec<Match>,
}

impl Round {
    pub fn is_complete(&self) -> bool {
        !self.matches.is_empty() && self.matches.iter().all(Match::is_played)
    }

    pub fn played_count(&self) -> usize {
        self.matches.iter().filter(|m| m.is_played()).count()
    }
}

/// Serializable tournament state — the single source of truth shared by the
/// CLI, the WASM bindings and the landing app.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tournament {
    pub name: String,
    pub seed: u64,
    pub clubs: Vec<Club>,
    pub teams: Vec<TeamState>,
    /// Completed and/or current rounds. `rounds.len()` is the number of
    /// generated rounds; the last one may be partially played.
    pub rounds: Vec<Round>,
    /// Total rounds to play (15 for 32 clubs).
    pub rounds_total: u32,
    /// RNG state for deterministic continuation.
    pub rng_state: u64,
}
