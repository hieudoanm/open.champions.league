# 09 — Testing Strategy

## Rust (`crates/champions-core/tests/invariants.rs`)

14 spec-invariant tests run full sampled tournaments:

1. exactly 16 matches per round
2. every club plays exactly once per round (no byes)
3. every club plays 15 matches total
4. no repeated opponent across the tournament
5. no club exceeds 8 home / 8 away; final split is 8/7 or 7/8
6. win = 1.0, draw = 0.5, loss = 0.0 exactly
7. Buchholz = sum of opponents' points (verified on fixtures)
8. tiebreak order respected in standings
9. champion = rank 1 after round 15
10. restart resets all history
11. deterministic replay from same seed
12. same-score pairing preferred where possible
13. generate_round refuses when current round incomplete / all rounds done
14. `custom_round_count_scales_venue_quota` — a 10-round tournament ends
    with an exact 5/5 home-away split

A 200-seed stress run verified venue feasibility across the whole club DB
(manual stress harness, not committed).

## Landing

- `src/lib/derive.test.ts` — vitest unit tests for points accumulation,
  match scoring, formatting.
- `src/lib/format/swissknockout.test.ts` — bracket seeding, leg
  orientation, winner propagation, ET/penalty decider, determinism.
- `e2e/smoke.spec.ts` — Playwright: swiss/full generate → simulate →
  champion, plus swiss/knockout 10 rounds → top-8 bracket → champion.
  Runs against `pnpm dev`.

## Commands

```bash
cargo test --workspace
pnpm --filter @open.champions.league/landing test
pnpm --filter @open.champions.league/landing test:e2e
```
