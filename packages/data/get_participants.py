"""Select Champions League participants from the Opta CSVs.

Three formats, three slot allocations over the same association ranking:

- `swiss_participants` — the 32-club Swiss league phase::

      4 + 4 + 4 + 3 + 3 + 3 + 2 + 2 + 2 + 1 + 1 + 1 + 1 + 1 = 32

  i.e. the top 3 associations get 4 slots, the next 3 get 3, the next 3 get
  2, and the next 5 get 1 — 14 associations in total.

- `league_participants` — the compact league phase::

      4 + 4 + 3 + 3 + 2 = 16

  the top 5 associations get 4, 4, 3, 3 and 2 slots.

- `cup_participants` — the 128-club knockout cup: the Swiss 32 first, then
  the best remaining European top-flight clubs by Opta rank.

Ranking proxy
-------------
UEFA club coefficients are not in the Opta data, so associations are
ranked by their best league's `confederationRank` among European
leagues. Only the association's highest-ranked (top-flight) league
donates clubs, which automatically excludes second divisions such as the
EFL Championship or the Bundesliga's second tier.

Within each selected league the top `slots` clubs are taken by Opta club
rank (the `rank` column, ascending).

Output: `participants_swiss.csv`, `participants_league.csv` and
`participants_cup.csv` next to this script.

Run:  python get_participants.py
"""

import csv
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
LEAGUES_CSV = HERE / "csv" / "leagues.csv"
CLUBS_CSV = HERE / "csv" / "clubs.csv"
OUT_DIR = HERE / "csv"

SWISS_SLOTS = [4, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1]
LEAGUE_SLOTS = [4, 4, 3, 3, 2]
CUP_SIZE = 128


def load_leagues() -> dict[str, dict]:
    with LEAGUES_CSV.open(newline="") as f:
        return {
            r["leagueId"]: r
            for r in csv.DictReader(f)
            if r["confederationName"] == "Europe"
        }


def association_ranking(leagues: dict[str, dict]) -> list[dict]:
    """One entry per association: its best-ranked European league."""
    best: dict[str, dict] = {}
    for league in leagues.values():
        country = league["countryName"]
        rank = int(league["confederationRank"])
        if country not in best or rank < int(best[country]["confederationRank"]):
            best[country] = league
    return sorted(best.values(), key=lambda r: int(r["confederationRank"]))


def load_clubs_by_league() -> dict[str, list[dict]]:
    clubs: dict[str, list[dict]] = {}
    with CLUBS_CSV.open(newline="") as f:
        for row in csv.DictReader(f):
            if row["confederation"] != "Europe":
                continue
            clubs.setdefault(row["leagueId"], []).append(row)
    for rows in clubs.values():
        rows.sort(key=lambda r: int(r["rank"]))
        seen, deduped = set(), []
        for r in rows:
            if r["contestantId"] not in seen:
                seen.add(r["contestantId"])
                deduped.append(r)
        rows[:] = deduped
    return clubs


def pick_row(league: dict, club: dict) -> dict:
    return {
        "association": league["countryName"],
        "association_rank": league["confederationRank"],
        "league": league["leagueName"],
        "club": club["contestantName"],
        "club_rank": club["rank"],
        "rating": club["currentRating"],
    }


def pick_by_slots(
    associations: list[dict],
    slots: list[int],
    clubs_by_league: dict[str, list[dict]],
) -> list[dict]:
    """Top-`slots` clubs from each association's best league, in order."""
    picks: list[dict] = []
    for league, n in zip(associations, slots):
        league_clubs = clubs_by_league.get(league["leagueId"], [])
        if len(league_clubs) < n:
            print(
                f"warning: {league['leagueName']} has only "
                f"{len(league_clubs)} clubs, wanted {n}",
                file=sys.stderr,
            )
        for club in league_clubs[:n]:
            picks.append(pick_row(league, club))
    return picks


def swiss_participants(
    associations: list[dict], clubs_by_league: dict[str, list[dict]]
) -> list[dict]:
    """The 32-club Swiss league phase (14 associations)."""
    picks = pick_by_slots(associations, SWISS_SLOTS, clubs_by_league)
    if len(picks) != 32:
        raise ValueError(f"expected 32 swiss participants, got {len(picks)}")
    return picks


def league_participants(
    associations: list[dict], clubs_by_league: dict[str, list[dict]]
) -> list[dict]:
    """The 16-club compact league phase (top 5 associations)."""
    picks = pick_by_slots(associations, LEAGUE_SLOTS, clubs_by_league)
    if len(picks) != 16:
        raise ValueError(f"expected 16 league participants, got {len(picks)}")
    return picks


def cup_participants(
    swiss: list[dict],
    leagues: dict[str, dict],
    clubs_by_league: dict[str, list[dict]],
) -> list[dict]:
    """128-club cup: the Swiss 32 first, then best remaining clubs by rank."""
    chosen = {p["club"] for p in swiss}
    rest: list[tuple[int, dict, dict]] = []
    for league_id, rows in clubs_by_league.items():
        league = leagues.get(league_id)
        if league is None:
            continue
        for row in rows:
            if row["contestantName"] not in chosen:
                rest.append((int(row["rank"]), league, row))
    rest.sort(key=lambda t: t[0])

    picks = list(swiss)
    for _, league, row in rest:
        if len(picks) >= CUP_SIZE:
            break
        picks.append(pick_row(league, row))
    if len(picks) != CUP_SIZE:
        raise ValueError(f"expected {CUP_SIZE} cup participants, got {len(picks)}")
    return picks


def write_csv(path: Path, picks: list[dict]) -> None:
    fieldnames = [
        "association",
        "association_rank",
        "league",
        "club",
        "club_rank",
        "rating",
    ]
    with path.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames)
        w.writeheader()
        w.writerows(picks)


def main() -> int:
    leagues = load_leagues()
    associations = association_ranking(leagues)
    clubs_by_league = load_clubs_by_league()

    swiss = swiss_participants(associations, clubs_by_league)
    league = league_participants(associations, clubs_by_league)
    cup = cup_participants(swiss, leagues, clubs_by_league)

    write_csv(OUT_DIR / "participants_swiss.csv", swiss)
    write_csv(OUT_DIR / "participants_league.csv", league)
    write_csv(OUT_DIR / "participants_cup.csv", cup)

    for p in swiss:
        print(f"{p['association']:<14} {p['league']:<32} {p['club']}")
    print(f"\nwrote {len(swiss)} swiss participants")
    for p in league:
        print(f"{p['association']:<14} {p['league']:<32} {p['club']}")
    print(f"\nwrote {len(league)} league participants")
    print(f"wrote {len(cup)} cup participants")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(1)
