//! Match simulation — Poisson goal model driven by club attack/defence
//! ratings, home advantage and seeded randomness.

use crate::rng::Rng;
use crate::types::Club;

/// Baseline expected goals per team per match at neutral ratings.
const BASE_LAMBDA: f64 = 1.45;
/// Home teams score more, away teams less.
const HOME_BOOST: f64 = 1.32;
const AWAY_DAMP: f64 = 0.78;
/// Ratings are normalised around this value.
const RATING_NORM: f64 = 72.0;
/// Sanity cap on simulated goals.
const MAX_GOALS: u32 = 12;

/// Expected goals for `team` against `opp` with the given venue.
pub fn expected_goals(team: &Club, opp: &Club, is_home: bool) -> f64 {
    let attack = (team.attack / RATING_NORM).powf(0.9);
    let defence = (opp.defence / RATING_NORM).powf(-0.7);
    let venue = if is_home { HOME_BOOST } else { AWAY_DAMP };
    (BASE_LAMBDA * attack * defence * venue).clamp(0.05, 6.0)
}

/// Expected goals at a neutral venue — no venue multiplier either way.
pub fn expected_goals_neutral(team: &Club, opp: &Club) -> f64 {
    let attack = (team.attack / RATING_NORM).powf(0.9);
    let defence = (opp.defence / RATING_NORM).powf(-0.7);
    (BASE_LAMBDA * attack * defence).clamp(0.05, 6.0)
}

/// Simulate a scoreline. Returns `(home_goals, away_goals)`.
pub fn simulate_scoreline(home: &Club, away: &Club, rng: &mut Rng) -> (u16, u16) {
    let lambda_h = expected_goals(home, away, true);
    let lambda_a = expected_goals(away, home, false);
    let hg = rng.poisson(lambda_h).min(MAX_GOALS);
    let ag = rng.poisson(lambda_a).min(MAX_GOALS);
    (hg as u16, ag as u16)
}
