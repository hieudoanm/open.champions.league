# packages/data

Data package for open.champions.league. Contains football data (leagues, clubs) sourced from the Opta Power Rankings API.

## Environment

- Python managed with [uv](https://docs.astral.sh/uv/)
- Python version pinned in `.python-version`
- Set up with `uv sync` — creates `.venv` from `pyproject.toml` / `uv.lock`

## Data

- `csv/leagues.csv` — 454 leagues from `https://dataviz.theanalyst.com/opta-power-rankings/league-meta.json` (leagueId, leagueName, country, confederation, global/confederation ranks, ratings)
- `csv/clubs.csv` — club data

## Refreshing data

```sh
uv run python fetch_leagues.py   # leagues
uv run python fetch_clubs.py     # clubs
```

## Verification

- `uv sync` must succeed
- Validate CSVs load: `uv run python -c "import csv; print(len(list(csv.DictReader(open('csv/leagues.csv')))))"`
