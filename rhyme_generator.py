"""Builds the rhyme of any day past the hand-written catalog from the line banks in rhyme_banks/.

The same language and day number always give the same rhyme. No network or API key is used.
python3 rhyme_generator.py hindi 500    # prints day 500's rhyme
"""

import json
import random
import re
from functools import lru_cache
from itertools import permutations
from pathlib import Path

ROOT = Path(__file__).parent
# id prefixes pick the playlist (upload.py) and the 3D prop (web3d/props.js)
THEMES = {"animals": "farm", "colors": "color", "numbers": "count", "fruits": "food", "vehicles": "veh",
          "nature": "nat", "habits": "habit", "bedtime": "lull"}
ITEMS = 8
TITLES = list(permutations(range(ITEMS), 3))  # the three items a title names
VERSES = len(TITLES) * 5 * 6 * 6  # different lyrics per theme

CHORDS = {"C": (60, 64, 67), "F": (65, 69, 72), "G": (62, 67, 71), "Am": (60, 64, 69)}
PENTATONIC = (60, 62, 64, 67, 69, 72)
PROGRESSIONS = ("C G Am F", "C C F C", "C Am F G", "C F C G", "F G C C", "Am F G G")


@lru_cache(maxsize=None)
def bank(language):
    """{"labels": {theme: str}, theme: [(name, line)], "openers": [line], "closers": [line]}"""
    text = (ROOT / "rhyme_banks" / f"{language}.txt").read_text(encoding="utf-8")
    result = {"labels": {}}
    for block in text.strip().split("\n\n"):
        head, *rows = block.split("\n")
        section, label = re.fullmatch(r"\[(\w+)\] ?(.*)", head).groups()
        if section in THEMES:
            result["labels"][section] = label
            rows = [tuple(row.split(" | ")) for row in rows]
        result[section] = rows
    return result


def words(line):
    """(word, syllables) pairs. English banks mark a longer word with `:n` inside it, as in `hap:2py`;
    several marks add up, as in `ba:1na:1na:1`."""
    return [(re.sub(r":\d", "", word), sum(map(int, re.findall(r":(\d)", word))) or 1) for word in line.split()]


def tune(rng, notes, chords):
    """`notes` notes over two bars of 4/4: chord tones on the beat, pentatonic steps between."""
    beats = [1.0] * notes
    for i in range(max(notes - 8, 0)):  # long lines sing their first words in half beats
        beats[2 * i] = beats[2 * i + 1] = 0.5
    spare = 8 - sum(beats)
    i = notes - 1
    while spare > 0:  # short lines hold their last words longer
        beats[i] += min(spare, 1.0)
        spare -= min(spare, 1.0)
        i = i - 1 if i else notes - 1
    at, last, melody = 0.0, rng.choice((64, 67)), []
    for length in beats:
        pool = CHORDS[chords[int(at // 2)]] if at % 1 == 0 else PENTATONIC
        last = rng.choice(sorted(pool, key=lambda n: (abs(n - last), n))[:3])
        melody.append([last, int(length) if length == int(length) else length])
        at += length
    return melody


def generate(language, day, sung=False):
    """The catalog entry for `day`, counted from catalog.START_DATE. `sung` adds syllable counts per word."""
    lines_bank = bank(language)
    theme = list(THEMES)[day % len(THEMES)]
    round_, k = divmod(day // len(THEMES), len(TITLES))
    pick = (k * 107 + 11) % len(TITLES)  # 107 is coprime with len(TITLES), so every title is used once
    chosen = list(TITLES[pick])
    rest = [i for i in range(ITEMS) if i not in chosen]
    chosen.append(rest[(pick + round_) % 5])
    opener = lines_bank["openers"][(pick + round_ // 5) % 6]
    closer = lines_bank["closers"][(pick // 6 + round_ // 30) % 6]
    items = lines_bank[theme]
    text = [words(line) for line in [opener, *(items[i][1] for i in chosen), closer]]

    names = [words(name)[0][0] if ":" in name else name for name, _ in items]
    comma = "، " if language == "arabic" else ", "
    title = f"{comma.join(names[i] for i in TITLES[pick])} | {lines_bank['labels'][theme]}"
    if round_:
        title += f" {round_ + 1}"

    rng = random.Random(f"{language}/{day}")
    melody, harmony = [], []
    for i, line in enumerate(text):
        chords = "F G C C" if i == len(text) - 1 else rng.choice(PROGRESSIONS)
        notes = sum(count for _, count in line) if sung else 8
        melody.append(tune(rng, notes, chords.split()))
        harmony.append(chords)
    melody[-1][-1][0] = 60

    key = re.sub(r":\d", "", bank("english")[theme][chosen[0]][0]).lower().replace(" ", "-")
    return {
        "id": f"{THEMES[theme]}-{key}-gen-{day}",
        "theme": "night" if theme == "bedtime" else "day",
        "tempo_bpm": 100,
        "repeat": 1,
        "shots": ["show", "close", "prop", "dance"],
        "melody": melody,
        "harmony": harmony,
        language: {
            "title": title,
            "tags": [title, lines_bank["labels"][theme]],
            "lines": [[[word, count] if sung else word for word, count in line] for line in text],
        },
    }


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("language")
    p.add_argument("day", type=int)
    a = p.parse_args()
    print(json.dumps(generate(a.language, a.day, sung=a.language == "english"), ensure_ascii=False))
