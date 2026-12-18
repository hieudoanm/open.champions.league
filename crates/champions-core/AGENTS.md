# crates/champions-core

Pure Champions League Swiss-system simulation engine — no CLI/browser/IO
concerns. See root AGENTS.md for workspace conventions.

## Modules

- `types.rs` — serde `Club`, `TeamState`, `Match`, `Round`, `Tournament`,
  `Standing`, `TournamentStats`; `Tournament::to_json`/`from_json`.
- `clubs.rs` + `data/clubs.csv` — built-in club DB (UEFA coefficient,
  attack/defence ratings); `default_clubs`, `parse_clubs_csv`,
  `sample_clubs`.
- `rng.rs` — deterministic `Rng` (seeded; state persisted in
  `Tournament.rng_state` for replay).
- `pairing.rs` — score groups, float selection, cost-weighted matching.
- `blossom.rs` — Edmonds max-cardinality matching (feasibility).
- `venue.rs` — home/away orientation; enforces 8/7 final split.
- `matchsim.rs` — Poisson-style score simulation with home advantage.
- `standings.rs` — W/D/L/GF/GA/GD/points + Buchholz + modified
  Buchholz + full tiebreak chain.
- `stats.rs` — tournament statistics dashboard aggregates.
- `tournament.rs` — orchestration: `new`, `generate_round`,
  `simulate_match`, `simulate_round`, `record_result`, `standings`,
  `stats`, `sample_tournament`.

## Rules

- Pairing is deterministic for a given `(state, rng_state)` — never use
  unordered iteration or wall-clock in pairing paths.
- No-rematch is a hard constraint; a complete matching beats perfect
  same-score pairing.
- Spec invariants live in `tests/invariants.rs` — keep them green.
