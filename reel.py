"""Cut a vertical 1080x1920 highlight reel for Facebook and Instagram from a rendered rhyme.

python3 reel.py english [--rhyme ID] [--video FILE] [--seconds 30]
"""

import argparse
import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, features

from catalog import ROOT, daily_id, find, load_config, video_path

WIDTH, HEIGHT = 1080, 1920
SECONDS = 30
CTA = {"english": "More rhymes on YouTube", "hindi": "और बालगीत YouTube पर",
       "gujarati": "વધુ બાળગીતો YouTube પર", "marathi": "आणखी बडबड गीते YouTube वर",
       "tamil": "மேலும் பாடல்கள் YouTube இல்", "telugu": "మరిన్ని పాటలు YouTube లో",
       "malayalam": "കൂടുതൽ പാട്ടുകൾ YouTube ൽ", "bengali": "আরও ছড়া YouTube এ",
       "punjabi": "ਹੋਰ ਗੀਤ YouTube ਤੇ", "arabic": "المزيد على YouTube",
       "portuguese": "Mais músicas no YouTube", "spanish": "Más canciones en YouTube"}
FONT = ROOT / "assets" / "fonts" / "Baloo2.ttf"


def reel_path(rhyme_id, language):
    return ROOT / "output" / "reels" / f"melopop-{rhyme_id}-{language}-reel.mp4"


def typeface(size, font=None):
    """ExtraBold face of Baloo 2, or of the `font` a language needs for its script."""
    face = ImageFont.truetype(str(FONT.with_name(font) if font else FONT), size)
    face.set_variation_by_name("ExtraBold")
    return face


def wrap(draw, text, font, width):
    lines = []
    for word in text.split():
        if lines and draw.textlength(f"{lines[-1]} {word}", font=font) <= width:
            lines[-1] += f" {word}"
        else:
            lines.append(word)
    return lines


def overlay(rhyme, language, channel, brand, font=None):
    """Transparent layer with the brand and title above the video and the call to action below."""
    if not features.check("raqm"):
        raise RuntimeError("Pillow has no raqm text layout (install libfribidi0): Hindi would render wrongly")
    image = Image.new("RGBA", (WIDTH, HEIGHT))
    draw = ImageDraw.Draw(image)

    def text(value, centre, size, fill):
        while True:
            face = typeface(size, font)
            lines = wrap(draw, value, face, 960)
            if size <= 32 or (len(lines) <= 2 and all(draw.textlength(x, font=face) <= 960 for x in lines)):
                break
            size -= 4
        for i, line in enumerate(lines):
            y = centre + (i - (len(lines) - 1) / 2) * size * 1.3
            draw.text((WIDTH / 2, y), line, font=face, fill=fill, anchor="mm",
                      stroke_width=8, stroke_fill="#2b1a5e")

    text(brand, 300, 84, "#ffd23f")
    text(rhyme[language]["title"], 485, 76, "#ffffff")
    text(CTA[language], 1380, 60, "#ffffff")
    if channel["handle"] != "PENDING":
        text(channel["handle"], 1480, 64, "#ff7396")
    return image


def ffmpeg_command(video, layer, target, seconds):
    """`seconds` must not exceed the video's length, so that the fade-out is heard."""
    graph = (
        "[0:v]split=2[a][b];"
        "[a]scale=270:480:force_original_aspect_ratio=increase,crop=270:480,boxblur=8:2,"
        f"eq=saturation=1.4,scale={WIDTH}:{HEIGHT},setsar=1[back];"
        f"[b]scale={WIDTH}:-2:flags=lanczos,setsar=1[front];"
        "[back][front]overlay=(W-w)/2:(H-h)/2[framed];"
        "[framed][1:v]overlay=0:0,format=yuv420p[v]"
    )
    return ["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-i", str(layer),
            "-filter_complex", graph, "-map", "[v]", "-map", "0:a",
            "-af", f"afade=t=out:st={max(seconds - 1, 0):.3f}:d=1", "-t", f"{seconds:.3f}", "-r", "30",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "10M", "-bufsize", "20M",
            "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-movflags", "+faststart", str(target)]


def duration(video):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          str(video)], check=True, capture_output=True, text=True)
    return float(out.stdout)


def make_reel(video, target, layer, seconds=SECONDS):
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "overlay.png"
        layer.save(png)
        subprocess.run(ffmpeg_command(video, png, target, min(seconds, duration(video))), check=True)


def main(argv=None):
    config = load_config()
    parser = argparse.ArgumentParser()
    parser.add_argument("language", choices=config["languages"])
    parser.add_argument("--rhyme", help="rhyme id from the language's catalog (default: today's)")
    parser.add_argument("--video", type=Path, help="default: the file render3d.py writes")
    parser.add_argument("--seconds", type=int, default=SECONDS, choices=range(3, 91), metavar="3..90")
    args = parser.parse_args(argv)

    rhyme = find(args.rhyme or daily_id(language=args.language), args.language)
    video = args.video or video_path(rhyme["id"], args.language)
    if not video.is_file():
        parser.error(f"no such video: {video}")
    cfg = config["languages"][args.language]
    target = reel_path(rhyme["id"], args.language)
    make_reel(video, target, overlay(rhyme, args.language, cfg["youtube"], cfg["brand"], cfg.get("font")),
              args.seconds)
    print(target)


if __name__ == "__main__":
    main()
