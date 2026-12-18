# 00 — Overview

open.champions.league is a **simulation hub** offering six Champions
League formats over the same Opta power rankings — from pure Swiss-system
league phases (the pairing method used in chess) to seeded knockout cups.

## Formats

| Format                  | Route                          | Clubs | Structure                                                        |
| ----------------------- | ------------------------------ | ----- | ---------------------------------------------------------------- |
| Cup · single elim.      | `/simulation/cup/single`       | 128   | seeded bracket, two-legged ties, neutral final                   |
| Cup · double elim.      | `/simulation/cup/double`       | 128   | winners + losers brackets, grand final                           |
| League · single RR      | `/simulation/league/single`    | 16    | everyone once, 3–1–0                                             |
| League · double RR      | `/simulation/league/double`    | 16    | everyone home and away, 3–1–0                                    |
| Swiss + knockout        | `/simulation/swiss/knockout`   | 32    | 10 Swiss rounds → top 8 into QF/SF/F two-legged ties             |
| Swiss · full            | `/simulation/swiss/full`       | 32    | 15 Swiss rounds, champion = rank 1                               |

The hub at `/simulation` groups them **Single** (cup single, league
single, swiss+knockout) and **Double** (cup double, league double,
swiss full).

## Swiss competition format (full)

| Parameter          | Value                           |
| ------------------ | ------------------------------- |
| Clubs              | 32                              |
| Rounds             | 15 (10 for swiss+knockout)      |
| Matches per round  | 16                              |
| Total matches      | 240 (160 + 14 KO legs)          |
| Scoring            | 1 / 0.5 / 0 (win / draw / loss) |
| Max score          | 15.0                            |
| Home matches       | ceil/floor split per `rounds_total` (8/7 at 15, 5/5 at 10) |
| Away matches       | complementary split             |
| Repeated opponents | prohibited                      |
| Knockout stages    | none (full) / top-8 QF-SF-F (knockout variant) |

The club ranked **1st after the final round is the champion** of the pure
Swiss format. There are no groups, no seeded bracket, no playoffs.

## Swiss pairing

- Round 1: coefficient draw — seed _i_ vs seed _i+16_.
- Later rounds: pairings are computed from the standings after every
  round. Teams with identical points pair first; odd score groups float
  one team into an adjacent group; a constrained min-cost matching engine
  guarantees a complete valid pairing with no rematches. Big point gaps
  are penalized superlinearly, favouring adjacent-group floats
  (FIDE-Dutch-like behaviour).
- Home/away is allocated after pairing with a strong preference for
  strict alternation (chess "colour" balance) subject to the quota.

## Knockout ties (cup + swiss+knockout)

Two-legged home-and-away ties seeded by rank (better seed hosts the
second leg); aggregate score decides, level aggregates go to extra time
then penalties. The 128-club cup adds a neutral-venue final; the
swiss+knockout variant uses the top-8 Swiss standings as seeds.

## Surfaces

1. **`champions-core`** — deterministic Rust Swiss engine (pairing,
   venue, match simulation, standings, tiebreaks, statistics).
2. **`champions-cli`** — `champions-league` binary for scripting.
3. **`champions-wasm`** — Swiss engine compiled to WebAssembly.
4. **`packages/landing`** — Next.js static site: marketing page +
   `/simulation` hub. Swiss formats use the WASM engine; league/cup
   formats use framework-free TypeScript engines
   (`src/lib/format/`).
