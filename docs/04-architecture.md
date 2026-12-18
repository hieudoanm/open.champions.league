# 04 — Architecture

```
crates/champions-core   pure engine — no I/O, no UI
crates/champions-cli    clap binary → JSON state file
crates/champions-wasm   wasm-bindgen JSON-in/JSON-out shell → @champions/wasm
packages/landing        Next.js static export; owns all UI state.
                        League/cup formats run on framework-free TS
                        engines in src/lib/format/ (no WASM).
```

## Data flow

- Tournament state is a single serializable `Tournament` struct
  (`types.rs`): clubs, per-team aggregates (`TeamState` incl. opponent and
  venue history), rounds of matches, RNG state.
- Every mutation goes through `Tournament` methods (`generate_round`,
  `simulate_match`, `simulate_round`, `record_result`) which keep state
  consistent; the CLI/WASM serialize before/after.
- WASM API = thin string functions (`generate_round(state_json) ->
state_json`, `standings`, `stats`, `info`, `new_default_tournament`,
  `parse_clubs_csv_json`, `export_state`).
- Landing keeps the serialized `Tournament` in React state, mirrors it to
  `localStorage`, and re-derives standings/stats/info via WASM calls after
  every mutation. The swiss+knockout format additionally keeps a
  `Knockout` bracket object (TS, `src/lib/format/swissknockout.ts`)
  persisted alongside under `ucl-swiss-knockout-v1`.

## Pairing pipeline (per round)

1. Sort clubs by points → score groups.
2. Choose floats for odd groups (prefer not-previously-floated, smallest
   point gap, venue needs).
3. Build candidate edges between remaining pairable clubs; hard-reject
   rematches; cost = point diff + venue urgency + float/opponent-strength
   terms.
4. Edmonds blossom finds a max-cardinality feasible matching; 2-opt swaps
   reduce cost. Result: 16 matches, every club exactly once.
5. Venue allocator orients each match to satisfy the home/away quota
   (ceil/floor of `rounds_total`) while preferring strict alternation.
