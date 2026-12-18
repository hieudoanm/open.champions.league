# 07 — UI/UX Design

Two surfaces: a marketing landing at `/` (shared
`components/landing/` molecules — Hero/Features/CTA/Footer, same pattern as
open.fifa.world.cup) and the playable simulator hub at `/simulation`.
DaisyUI 5 + Tailwind 4, monochrome `ucl-light`/`ucl-dark` themes, flat
fully-rounded buttons, white cards with gray borders only.

## Routes

- `/` — marketing landing: hero, six-format grid (Single/Double groups),
  Swiss-system explainer, features, CTA.
- `/simulation` — format hub grouped **Single** (cup single, league
  single, swiss+knockout) and **Double** (cup double, league double,
  swiss full).
- `/simulation/swiss` — Swiss sub-hub → `/simulation/swiss/full`
  (`TournamentApp`, 15 rounds) and `/simulation/swiss/knockout`
  (`SwissKnockoutApp`, 10 rounds + top-8 bracket).
- `/simulation/league/{single,double}` — `LeagueApp`.
- `/simulation/cup/{single,double}` — `CupApp` / `DoubleElimApp`.

## Simulator layout (all formats)

- FIFA-style header band: kicker, title, description, deterministic seed,
  live stat boxes (clubs / rounds / matches played).
- Single `Controls` card: action row (Generate / Simulate round /
  Simulate tournament / Export / New tournament / Load saved), seed input
  + Random, format meta line, status line + progress bar.
- Border-bottom tab bar (no boxed tabs); content grid `max-w-[1800px]`.

## Swiss tabs

- **Overview** — round/matches/leader/seed stats, top-8 and bottom-8,
  current-round fixture preview, champion banner.
- **Teams** — standings-ranked table (rank badge, club, country, P/W/D/L,
  GF, GA, GD, pts, Buchholz, coefficient, ATK/DEF, H/A); expandable rows
  list every match the club played.
- **Fixtures** — round picker, matches sorted by highest current points,
  per-match home/away with pre-round points, manual score inputs + Set,
  per-match Sim, Sim-all.
- **Pairings** — same data as fixtures plus same-group/float badges.
- **Standings** — W/D/L, goals, points, Buchholz, modified Buchholz;
  dedicated Country column; champion/top-8 highlighted.
- **Statistics** — 12-stat grid (`md:grid-cols-2 xl:grid-cols-3`),
  non-integer values at 2 decimals.
- **History** — rounds in `lg:grid-cols-3`.
- **Knockout** (swiss+knockout only) — QF/SF/F columns of tie cards:
  participants by seed rank, per-leg scores, aggregate, winner bold,
  per-leg Sim + manual entry, per-round Sim buttons, champion banner.

## Persistence

Serialized state JSON in `localStorage` per format
(`ucl-tournament-v1`, `ucl-swiss-knockout-v1`, …), autosaved on every
mutation; Export downloads the file, Import restores (accepts both the
bare state and the `{tournament, knockout}` wrapper).
