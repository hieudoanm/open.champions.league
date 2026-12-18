# 02 — Features

## champions-core

- Club database: ~56 European clubs with UEFA coefficient, attack and
  defence ratings (`data/clubs.csv`, parsed by `clubs.rs`).
- Swiss pairing engine: score groups → float selection → cost-weighted
  perfect matching (Edmonds blossom for feasibility + 2-opt improvement).
  Cost terms: point difference (with a superlinear big-gap penalty),
  venue urgency, home/away desire clashes, previous floats, opponent
  strength, same-group preference.
- Configurable round count (`Tournament::with_rounds`); venue allocator
  derives the home/away quota from `rounds_total` (8/7 at 15, 5/5 at 10)
  and prefers strict alternation like chess colours.
- Home/away allocator: feasibility-aware orientation respecting the
  quota and minimising consecutive same-venue runs.
- Match simulator: Poisson-style goal model driven by attack/defence
  ratings, home advantage and deterministic RNG.
- Standings: W/D/L, GF/GA/GD, points, Buchholz, modified Buchholz; full
  tiebreak chain ending in coefficient → fair play → lot.
- Statistics: all spec §11 aggregates incl. biggest upset, consecutive
  streaks, home/away records, points distribution.
- JSON serialization of the whole `Tournament` for save/load.

## champions-cli

`new` (seed/random/custom CSV) · `fixtures` · `simulate` (round/match) ·
`result` (manual score) · `standings` · `stats` · `info` · `export`.
State persisted in a JSON file (`--state`, default
`champions-league.json`).

## Format engines (`src/lib/format/`, TypeScript)

- `simulate.ts` — Poisson scorelines shared by all formats.
- `league.ts` — circle-method round robin, 3–1–0, GD/GF/rating
  tiebreaks (single + double).
- `swissknockout.ts` — top-8 bracket: QF 1v8/4v5/2v7/3v6, two-legged ties,
  aggregate → ET → pens, better seed hosts leg 2.
- `doubleElim.ts` — 128-club winners/losers bracket with grand final.

## champions-wasm / landing

- `/simulation` hub groups six formats Single/Double; sub-hubs for
  `swiss`, `league`, `cup`.
- Swiss formats (`swiss/full` 15 rounds, `swiss/knockout` 10 rounds +
  bracket): merged `Controls` card (seed, generate/simulate/export/new/
  load), tabs Overview, Teams, Fixtures, Pairings, Standings, Statistics,
  History (+ Knockout bracket tab).
- League/cup formats have their own app components (`LeagueApp`,
  `CupApp`, `DoubleElimApp`) with the same controls/tab pattern.
- Round runner: generate next round, simulate whole round or whole
  tournament, simulate or manually enter each match/leg.
- Pairings view shows pre-round points and same-group/float badges;
  bracket views show ties with aggregate scores.
- Standings table highlights champion, top-8, bottom-8.
- localStorage autosave per format + JSON export/import; light/dark theme.

## Persistence

Serialized state JSON in `localStorage` per format
(`ucl-tournament-v1`, `ucl-swiss-knockout-v1`, league/cup keys),
autosaved on every mutation; Export downloads the file, Import restores.
