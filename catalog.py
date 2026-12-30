"""The rhyme catalog of each language and its daily rotation: the hand-written rhymes, then generated ones.

python3 catalog.py hindi    # prints today's rhyme id (UTC)
"""

import json
import re
from datetime import date as dt_date, datetime, timedelta, timezone
from pathlib import Path

import rhyme_generator

ROOT = Path(__file__).parent
START_DATE = dt_date(2027, 1, 1)


def load_config():
    return json.loads((ROOT / "config.json").read_text(encoding="utf-8"))


def load_rhymes(language="english"):
    return json.loads((ROOT / "catalogs" / f"{language}.json").read_text(encoding="utf-8"))["rhymes"]


def daily_id(date=None, buffer_days=0, language="english"):
    """The rhyme of a calendar date (+ optional buffer_days): each catalog entry once from START_DATE,
    then a generated rhyme for every later day."""
    base = date or datetime.now(timezone.utc).date()
    target = base + timedelta(days=buffer_days)
    rhymes = load_rhymes(language)
    idx = (target - START_DATE).days
    if idx < 0:
        return rhymes[(target.toordinal() - 1) % len(rhymes)]["id"]
    if idx < len(rhymes):
        return rhymes[idx]["id"]
    return generated(idx, language)["id"]


def generated(day, language):
    sung = load_config()["languages"][language]["vocal_style"] == "sung"
    return rhyme_generator.generate(language, day, sung)


def find(rhyme_id, language="english"):
    made = re.search(r"-gen-(\d+)$", rhyme_id)
    for rhyme in [generated(int(made[1]), language)] if made else load_rhymes(language):
        if rhyme["id"] == rhyme_id:
            return rhyme
    raise SystemExit(f"unknown rhyme '{rhyme_id}'; see render3d.py --list")


def video_path(rhyme_id, language):
    return ROOT / "output" / f"melopop-{rhyme_id}-{language}.mp4"


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("language", choices=load_config()["languages"])
    p.add_argument("--buffer-days", type=int, default=0)
    a = p.parse_args()
    print(daily_id(buffer_days=a.buffer_days, language=a.language))
