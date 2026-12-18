"""Fetch Opta league metadata and save to csv/leagues.csv.

Source data: https://dataviz.theanalyst.com/opta-power-rankings/league-meta.json
"""

import csv
import json
import urllib.request

SOURCE_URL = "https://dataviz.theanalyst.com/opta-power-rankings/league-meta.json"
OUTPUT = "csv/leagues.csv"


def main() -> None:
    data = json.loads(urllib.request.urlopen(SOURCE_URL, timeout=30).read().decode())
    keys: list[str] = []
    for row in data:
        for k in row:
            if k not in keys:
                keys.append(k)
    with open(OUTPUT, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        w.writerows(data)
    print(f"Saved {len(data)} leagues to {OUTPUT}")


if __name__ == "__main__":
    main()
