# 05 — Data Model

Serde-serializable types in `crates/champions-core/src/types.rs` (snake_case
JSON — mirrored in `packages/landing/src/lib/types.ts`).

- `Club` — `id`, `name`, `country`, `coefficient` (UEFA), `attack`,
  `defence` ratings.
- `TeamState` — `points` (f64, 1/0.5/0), `played`, `wins`, `draws`,
  `losses`, `gf`, `ga`, `opponents: Vec<u16>`, `venues: Vec<bool>`
  (true = home), `floats`.
- `Match` — `home`, `away` (club indexes), `home_goals`/`away_goals`
  (`Option<u16>`, `None` = unplayed), `same_group`, `floated` badges.
- `Round` — `number`, `matches: Vec<Match>` (always 16).
- `Tournament` — `name`, `seed`, `clubs`, `teams`, `rounds` (lazy — only
  generated rounds exist), `rounds_total` (15 full / 10 knockout variant), `rng_state`.
- `Standing` — rank + full W/D/L/GF/GA/GD/points/Buchholz/modified
  Buchholz + home/away counts.
- `TournamentStats` — all dashboard aggregates.

State file = `Tournament::to_json()`; `from_json` validates on load.
