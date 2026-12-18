//! champions-wasm — wasm-bindgen bindings over `champions-core`.
//! Thin JSON-in/JSON-out shell: the landing app owns all UI state.

use champions_core::clubs::{default_clubs, parse_clubs_csv, sample_clubs};
use champions_core::rng::Rng;
use champions_core::tournament::{sample_tournament, CLUB_COUNT};
use champions_core::types::{Club, Tournament};
use wasm_bindgen::prelude::*;

fn err(e: impl std::fmt::Display) -> JsValue {
    JsValue::from_str(&e.to_string())
}

fn parse_state(json: &str) -> Result<Tournament, JsValue> {
    Tournament::from_json(json).map_err(err)
}

fn to_json<T: serde::Serialize>(v: &T) -> Result<String, JsValue> {
    serde_json::to_string(v).map_err(err)
}

/// The built-in club database as a JSON array of `Club`.
#[wasm_bindgen]
pub fn default_clubs_json() -> String {
    to_json(&default_clubs()).unwrap_or_else(|_| "[]".to_string())
}

/// Create a tournament. `clubs_json` is a JSON array of clubs — pass the
/// full database with `random = true` to sample 32, or exactly 32 clubs
/// with `random = false`. Returns the serialized `Tournament`.
/// `rounds` overrides the default 15-round schedule (e.g. 10 for the
/// Swiss+knockout format).
#[wasm_bindgen]
pub fn new_tournament(
    clubs_json: &str,
    seed: u64,
    random: bool,
    rounds: u32,
) -> Result<String, JsValue> {
    let t = if random {
        let mut rng = Rng::new(seed);
        let pool: Vec<Club> = serde_json::from_str(clubs_json).map_err(err)?;
        let clubs = sample_clubs(&pool, CLUB_COUNT, &mut rng);
        Tournament::with_rounds(clubs, seed, rounds).map_err(err)?
    } else {
        let clubs: Vec<Club> = serde_json::from_str(clubs_json).map_err(err)?;
        Tournament::with_rounds(clubs, seed, rounds).map_err(err)?
    };
    to_json(&t)
}

/// Create a tournament from the built-in database (`random` picks 32 clubs;
/// otherwise the top 32 by UEFA coefficient).
#[wasm_bindgen]
pub fn new_default_tournament(seed: u64, random: bool) -> Result<String, JsValue> {
    let t = if random {
        sample_tournament(&default_clubs(), seed).map_err(err)?
    } else {
        let mut ranked = default_clubs();
        ranked.sort_by(|a, b| {
            b.coefficient
                .partial_cmp(&a.coefficient)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then_with(|| a.id.cmp(&b.id))
        });
        ranked.truncate(CLUB_COUNT);
        Tournament::new(ranked, seed).map_err(err)?
    };
    to_json(&t)
}

/// Parse a clubs CSV string into a JSON array of `Club`.
#[wasm_bindgen]
pub fn parse_clubs_csv_json(csv: &str) -> Result<String, JsValue> {
    to_json(&parse_clubs_csv(csv).map_err(err)?)
}

/// Generate fixtures for the next round. Returns updated state JSON.
#[wasm_bindgen]
pub fn generate_round(state_json: &str) -> Result<String, JsValue> {
    let mut t = parse_state(state_json)?;
    t.generate_round().map_err(err)?;
    to_json(&t)
}

/// Simulate every unplayed match in the current round. Returns state JSON.
#[wasm_bindgen]
pub fn simulate_round(state_json: &str) -> Result<String, JsValue> {
    let mut t = parse_state(state_json)?;
    t.simulate_round().map_err(err)?;
    to_json(&t)
}

/// Simulate a single match (0-based round/match indexes). Returns state JSON.
#[wasm_bindgen]
pub fn simulate_match(state_json: &str, round: usize, m: usize) -> Result<String, JsValue> {
    let mut t = parse_state(state_json)?;
    t.simulate_match(round, m).map_err(err)?;
    to_json(&t)
}

/// Record a manual scoreline. Returns state JSON.
#[wasm_bindgen]
pub fn record_result(
    state_json: &str,
    round: usize,
    m: usize,
    home_goals: u16,
    away_goals: u16,
) -> Result<String, JsValue> {
    let mut t = parse_state(state_json)?;
    t.record_result(round, m, home_goals, away_goals)
        .map_err(err)?;
    to_json(&t)
}

/// Ordered standings as JSON.
#[wasm_bindgen]
pub fn standings(state_json: &str) -> Result<String, JsValue> {
    let t = parse_state(state_json)?;
    to_json(&t.standings())
}

/// Tournament statistics as JSON.
#[wasm_bindgen]
pub fn stats(state_json: &str) -> Result<String, JsValue> {
    let t = parse_state(state_json)?;
    to_json(&t.stats())
}

/// Progress summary: name, seed, rounds played, leader, champion.
#[wasm_bindgen]
pub fn info(state_json: &str) -> Result<String, JsValue> {
    let t = parse_state(state_json)?;
    let standings = t.standings();
    let leader = standings.first();
    let info = serde_json::json!({
        "name": t.name,
        "seed": t.seed,
        "clubs": t.clubs.len(),
        "rounds_played": t.rounds.len(),
        "rounds_total": t.rounds_total,
        "complete": t.is_complete(),
        "leader": leader.map(|s| serde_json::json!({
            "name": s.name, "points": s.points, "rank": s.rank,
        })),
        "champion": if t.is_complete() { leader.map(|s| s.name.clone()) } else { None },
    });
    to_json(&info)
}

/// Re-serialize state (canonical form) — used for save/load round-trips.
#[wasm_bindgen]
pub fn export_state(state_json: &str) -> Result<String, JsValue> {
    let t = parse_state(state_json)?;
    to_json(&t)
}

// ---- Cup (64-club single elimination) ---------------------------------------

use champions_core::cup::Cup;

fn parse_cup(json: &str) -> Result<Cup, JsValue> {
    Cup::from_json(json).map_err(err)
}

/// Create a 64-club cup. `clubs_json` is a JSON array of exactly 64 clubs
/// in seed order (best first). Returns the serialized `Cup`.
#[wasm_bindgen]
pub fn new_cup(clubs_json: &str, seed: u64) -> Result<String, JsValue> {
    let clubs: Vec<Club> = serde_json::from_str(clubs_json).map_err(err)?;
    to_json(&Cup::new(clubs, seed).map_err(err)?)
}

/// Simulate one cup match (0-based round/match indexes). Returns state JSON.
#[wasm_bindgen]
pub fn cup_simulate_match(state_json: &str, round: usize, m: usize) -> Result<String, JsValue> {
    let mut cup = parse_cup(state_json)?;
    cup.simulate_match(round, m).map_err(err)?;
    to_json(&cup)
}

/// Simulate every unplayed match in a cup round. Returns state JSON.
#[wasm_bindgen]
pub fn cup_simulate_round(state_json: &str, round: usize) -> Result<String, JsValue> {
    let mut cup = parse_cup(state_json)?;
    cup.simulate_round(round).map_err(err)?;
    to_json(&cup)
}

/// Record a manual cup scoreline (draws auto-decided by ET/pens).
#[wasm_bindgen]
pub fn cup_record_result(
    state_json: &str,
    round: usize,
    m: usize,
    home_goals: u16,
    away_goals: u16,
) -> Result<String, JsValue> {
    let mut cup = parse_cup(state_json)?;
    cup.record_result(round, m, home_goals, away_goals)
        .map_err(err)?;
    to_json(&cup)
}

/// Cup summary: seed, progress, current round, champion.
#[wasm_bindgen]
pub fn cup_info(state_json: &str) -> Result<String, JsValue> {
    let cup = parse_cup(state_json)?;
    to_json(&cup.info())
}
