# data

Football data for open.champions.league, sourced from the [Opta Power Rankings](https://dataviz.theanalyst.com/opta-power-rankings/).

## Contents

- `csv/leagues.csv` — 454 leagues worldwide with rankings and ratings
- `csv/clubs.csv` — club data

## Setup

Requires [uv](https://docs.astral.sh/uv/):

```sh
uv sync
```

## Data source

`csv/leagues.csv` is generated from `https://dataviz.theanalyst.com/opta-power-rankings/league-meta.json`. Each row contains:

| Field                                                 | Description                            |
| ----------------------------------------------------- | -------------------------------------- |
| `leagueId` / `leagueName`                             | Opta league identifier and name        |
| `countryId` / `countryName`                           | Country of the league                  |
| `confederationId` / `confederationName`               | Confederation (e.g. Europe)            |
| `leagueSize`                                          | Number of teams in the league          |
| `globalRank` / `lastWeekGlobalRank`                   | Worldwide league rank                  |
| `confederationRank` / `lastWeekConfederationRank`     | Rank within confederation              |
| `top10Rating` / `top5Rating`                          | Average rating of top 10 / top 5 teams |
| `seasonAverageRating` / `lastWeekSeasonAverageRating` | League-wide average rating             |
