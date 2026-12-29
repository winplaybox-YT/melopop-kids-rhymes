"""Make the 1280x720 YouTube thumbnail from a bright frame of a rendered rhyme.

python3 thumbnail.py english [--rhyme ID] [--video FILE]
"""

import argparse
import re
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFont, ImageStat, features

from catalog import daily_id, find, load_config, video_path
from reel import FONT, wrap

SIZE = (1280, 720)
TIMES = (5, 6, 7, 8)
# the part of a 1280x720 video frame without the corner watermark and the karaoke lyrics
CLEAN = (176, 64, 1104, 586)
MAX_BYTES = 2_000_000


def thumbnail_path(rhyme_id, language):
    return video_path(rhyme_id, language).with_suffix(".jpg")


def frames(video):
    with tempfile.TemporaryDirectory() as tmp:
        for at in TIMES:
            png = Path(tmp) / f"{at}.png"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(at), "-i", str(video),
                            "-frames:v", "1", str(png)], check=True)
            if png.is_file():
                yield Image.open(png).convert("RGB")


def vividness(image):
    _, saturation, value = ImageStat.Stat(image.resize((160, 90)).convert("HSV")).mean
    return saturation + value


def font(size):
    face = ImageFont.truetype(str(FONT), size)
    face.set_variation_by_name("ExtraBold")
    return face


def compose(frame, title, brand):
    if not features.check("raqm"):
        raise RuntimeError("Pillow has no raqm text layout (install libfribidi0): Hindi would render wrongly")
    box = tuple(round(v * frame.width / SIZE[0]) for v in CLEAN)
    image = frame.crop(box).resize(SIZE, Image.LANCZOS)
    for enhance, amount in ((ImageEnhance.Color, 1.25), (ImageEnhance.Contrast, 1.08),
                            (ImageEnhance.Brightness, 1.03)):
        image = enhance(image).enhance(amount)
    draw = ImageDraw.Draw(image)

    name = re.sub(r"\s*\([^)]*\)$", "", title)
    size = 128
    while True:
        face = font(size)
        lines = wrap(draw, name, face, 1180)
        if size <= 48 or (len(lines) <= 2 and all(draw.textlength(x, font=face) <= 1180 for x in lines)):
            break
        size -= 4
    for i, line in enumerate(reversed(lines)):
        draw.text((SIZE[0] / 2, SIZE[1] - 30 - i * size * 1.15), line, font=face, fill="#ffe135",
                  anchor="ms", stroke_width=12, stroke_fill="#2b1a5e")

    face = font(48)
    width = draw.textlength(brand, font=face)
    draw.rounded_rectangle((28, 24, 28 + width + 52, 108), radius=42, fill="#ff3a6e", outline="white", width=6)
    draw.text((28 + 26 + width / 2, 66), brand, font=face, fill="white", anchor="mm")
    return image


def save(image, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    for quality in (92, 85, 75, 60):
        image.save(target, "JPEG", quality=quality)
        if target.stat().st_size < MAX_BYTES:
            return


def main(argv=None):
    config = load_config()
    parser = argparse.ArgumentParser()
    parser.add_argument("language", choices=config["languages"])
    parser.add_argument("--rhyme", help="rhyme id from rhymes.json (default: today's)")
    parser.add_argument("--video", type=Path, help="default: the file render3d.py writes")
    args = parser.parse_args(argv)

    rhyme = find(args.rhyme or daily_id())
    video = args.video or video_path(rhyme["id"], args.language)
    if not video.is_file():
        parser.error(f"no such video: {video}")
    target = thumbnail_path(rhyme["id"], args.language)
    best = max(frames(video), key=vividness)
    save(compose(best, rhyme[args.language]["title"], config["languages"][args.language]["brand"]), target)
    print(target)


if __name__ == "__main__":
    main()
