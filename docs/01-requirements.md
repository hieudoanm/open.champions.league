# 01 — Requirements

## Functional

- 32 clubs, 15 rounds, 16 matches per round, 240 matches total.
- 1–0.5–0 scoring; points are independent of goals/GD/wins for ranking
  purposes (those are tiebreakers/statistics only).
- Round 1 seeded by UEFA coefficient (upper half vs lower half).
- Subsequent pairings derived from standings: identical-score pairing
  preferred, controlled floats, no rematches, no byes.
- Home/away: every club ends 8/7 or 7/8; no 9th home or away match.
- Three result modes: simulate whole round, simulate one match, manual
  score entry.
- Standings updated after every match; Buchholz + modified Buchholz +
  full tiebreak chain.
- Statistics dashboard (spec §11 list) and full history of all rounds.
- Save/load tournament progress; reproducible from a seed.
- Club selection: top-32 by coefficient, random 32, or manual/CSV pick.

## Non-functional

- Deterministic: identical `(state, seed)` → identical pairings/results.
- Pairing engine must always find a complete valid matching; rematch ban
  is absolute.
- Engine UI-agnostic (core crate has no CLI/browser deps).
- Landing must work as a static export on GitHub Pages.

## Spec invariants (tested)

Every team plays once per round · exactly 16 matches/round · 15 matches
per team · no repeated opponent · no bye · ≤8 home and ≤8 away · win=1,
draw=0.5, loss=0 · Buchholz correctness · tiebreak order · champion =
rank 1 after R15 · restart resets history.
