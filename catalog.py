"""The rhyme catalog, the daily rotation and the YouTube metadata of each video.

python3 catalog.py    # prints today's rhyme id (UTC)
"""

import json
from datetime import date as dt_date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).parent
START_DATE = dt_date(2027, 1, 1)


def load_config():
    return json.loads((ROOT / "config.json").read_text(encoding="utf-8"))


def load_rhymes():
    return json.loads((ROOT / "rhymes.json").read_text(encoding="utf-8"))["rhymes"]


def daily_id(date=None, buffer_days=0):
    """Map calendar date (+ optional buffer_days) directly across the 5-year (1,826-day) catalog."""
    base = date or datetime.now(timezone.utc).date()
    target = base + timedelta(days=buffer_days)
    rhymes = load_rhymes()
    idx = (target - START_DATE).days
    if idx < 0:
        idx = (target.toordinal() - 1) % len(rhymes)
    else:
        idx = idx % len(rhymes)
    return rhymes[idx]["id"]


def find(rhyme_id):
    for rhyme in load_rhymes():
        if rhyme["id"] == rhyme_id:
            return rhyme
    raise SystemExit(f"unknown rhyme '{rhyme_id}'; see render3d.py --list")


def video_path(rhyme_id, language):
    return ROOT / "output" / f"melopop-{rhyme_id}-{language}.mp4"


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--buffer-days", type=int, default=0)
    a = p.parse_args()
    print(daily_id(buffer_days=a.buffer_days))
