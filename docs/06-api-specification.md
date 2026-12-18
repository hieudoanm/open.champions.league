# 06 — API Specification

## WASM (`@champions/wasm`, JSON strings)

| Function                                   | In                     | Out                         |
| ------------------------------------------ | ---------------------- | --------------------------- |
| `default_clubs_json()`                     | —                      | `Club[]`                    |
| `parse_clubs_csv_json(csv)`                | CSV text               | `Club[]`                    |
| `new_default_tournament(seed, random)`     | u64 seed, bool         | `Tournament` JSON           |
| `new_tournament(clubs_json, seed, random, rounds)` | clubs JSON, u64, bool, u32 | `Tournament` JSON           |
| `generate_round(state_json)`               | state                  | updated `Tournament`        |
| `simulate_round(state_json)`               | state                  | updated `Tournament`        |
| `simulate_match(state, round, m)`          | state, 0-based indexes | updated `Tournament`        |
| `record_result(state, round, m, hg, ag)`   | state, indexes, goals  | updated `Tournament`        |
| `standings(state_json)`                    | state                  | `Standing[]`                |
| `stats(state_json)`                        | state                  | `TournamentStats`           |
| `info(state_json)`                         | state                  | progress/champion summary   |
| `export_state(state_json)`                 | state                  | canonical `Tournament` JSON |

## CLI (`champions-league`)

Global: `--state <file.json>` (default `champions-league.json`).

- `new [--seed N] [--random] [--clubs file.csv] [--name "..."]`
- `fixtures` — generate next round (requires current round complete)
- `simulate [--round N] [--m I]` — current round, all of round N, or one match
- `result --round N --m I --home G --away G`
- `standings` · `stats` · `info` · `export`
