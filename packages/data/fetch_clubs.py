"""Fetch Opta men's club power rankings and save to csv/clubs.csv.

Adapted from https://github.com/sahil-gidwani/football-data-webscraping/blob/main/opta/power_rankings.py
Source data: https://dataviz.theanalyst.com/opta-power-rankings/index.js

Note: the upstream format has changed since the original script was written —
the ranking blocks are now plain JSON inside `JSON.parse(`[...]`)` template
literals and parse directly without the `comps` workaround. The first ranking
block is the men's rankings, the second the women's.
"""

import csv
import json
import re
import urllib.request

SOURCE_URL = "https://dataviz.theanalyst.com/opta-power-rankings/index.js"
OUTPUT = "csv/clubs.csv"


def extract_ranking_blocks(js: str) -> list[list[dict]]:
    blocks = re.findall(r"JSON\.parse\(`(\[.*?\])`\)", js, re.DOTALL)
    rankings = []
    for block in blocks:
        try:
            rows = json.loads(block)
        except Exception:
            continue
        if rows and {"rank", "contestantName"}.issubset(rows[0].keys()):
            rankings.append(rows)
    return rankings


def main() -> None:
    js = urllib.request.urlopen(SOURCE_URL, timeout=60).read().decode()
    rankings = extract_ranking_blocks(js)
    if not rankings:
        raise SystemExit("No ranking blocks found")
    men = rankings[0]

    # Normalize nested list fields (e.g. tournaments) to JSON strings for CSV
    keys: list[str] = []
    for row in men:
        for k in row:
            if k not in keys:
                keys.append(k)
    with open(OUTPUT, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        for row in men:
            w.writerow(
                {
                    k: json.dumps(v) if isinstance(v, (list, dict)) else v
                    for k, v in row.items()
                }
            )
    print(f"Saved {len(men)} clubs to {OUTPUT}")


if __name__ == "__main__":
    main()
