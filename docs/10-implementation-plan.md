# 10 — Implementation Plan

Delivered in this order:

1. **Scaffold** — Cargo workspace, pnpm/turbo, Makefile, hooks, CI,
   LICENSE, renovate.
2. **champions-core** — types, club DB, deterministic RNG, pairing
   (score groups + cost model), blossom matching, venue allocator,
   match simulator, standings/tiebreaks, stats, tournament orchestration.
3. **Invariant tests** — the 13 spec tests; venue-feasibility stress.
4. **champions-cli** — new/fixtures/simulate/result/standings/stats/info/
   export.
5. **champions-wasm** — JSON API + `@champions/wasm` package.
6. **Landing** — Next.js static export: setup, round runner, seven tabs,
   localStorage persistence.
7. **Docs** — this series + AGENTS.md files.

## Pairing engine notes

Greedy same-score pairing + repair was insufficient for home/away
feasibility in late rounds; the shipped engine uses Edmonds blossom
(max-cardinality feasible matching) seeded by score-group costs, then
2-opt improvement — this is what guarantees "a complete valid matching is
more important than perfect same-score pairings".
