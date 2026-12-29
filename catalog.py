"""The rhyme catalog, the daily rotation and the YouTube metadata of each video.

python3 catalog.py    # prints today's rhyme id (UTC)
"""

import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).parent


def load_config():
    return json.loads((ROOT / "config.json").read_text(encoding="utf-8"))


def load_rhymes():
    return json.loads((ROOT / "rhymes.json").read_text(encoding="utf-8"))["rhymes"]


def daily_id(date=None):
    """Monday (UTC) is the first rhyme of the catalog, Tuesday the second, and so on in rotation."""
    date = date or datetime.now(timezone.utc).date()
    rhymes = load_rhymes()
    return rhymes[(date.toordinal() - 1) % len(rhymes)]["id"]


def find(rhyme_id):
    for rhyme in load_rhymes():
        if rhyme["id"] == rhyme_id:
            return rhyme
    raise SystemExit(f"unknown rhyme '{rhyme_id}'; see render3d.py --list")


def video_path(rhyme_id, language):
    return ROOT / "output" / f"melopop-{rhyme_id}-{language}.mp4"


if __name__ == "__main__":
    print(daily_id())
