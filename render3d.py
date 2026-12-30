"""Render a rhyme from catalogs/: audio from audio.py, visuals from web3d/ (three.js).

python3 render3d.py [english hindi gujarati marathi] [--rhyme ID | --daily] [--stills 2,6,11] [--workers 4]
python3 render3d.py --list
"""

import argparse
import base64
import functools
import http.server
import os
import shutil
import subprocess
import threading
from multiprocessing import Process

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from PIL import Image
from playwright.sync_api import sync_playwright

from audio import FPS, SR, build_audio, srt
from catalog import ROOT, daily_id, find, load_config, load_rhymes, video_path

WORK = ROOT / "work3d"
OUT = ROOT / "output"
MODELS = ROOT / "assets/models"


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def log_message(self, *args):
        pass


def prepare(tts, rhyme, language, cfg):
    mix, voice, timeline, _, total, beat, starts = build_audio(tts, rhyme, language, cfg)
    step = SR // FPS
    env = np.array([np.sqrt(np.mean(voice[i * step:(i + 1) * step] ** 2)) for i in range(int(total * FPS))])
    env = np.clip(env / np.percentile(env[env > 0.01], 90), 0, 1)
    sf.write(WORK / f"{rhyme['id']}-{language}.wav", mix, SR)
    return {
        "brand": cfg["brand"],
        "font": cfg.get("font"),
        "rtl": cfg.get("rtl", False),
        "intro": cfg["intro"].format(brand=cfg["brand"]),
        "outro": cfg["outro"].format(brand=cfg["brand"]),
        "rhyme": rhyme["id"],
        "title": rhyme[language]["title"],
        "theme": rhyme["theme"],
        "shots": rhyme["shots"],
        "starts": [float(x) for x in starts],
        "beat": beat,
        "total": total,
        "frames": int(total * FPS),
        "env": env.round(3).tolist(),
        "timeline": [[(word, float(a), float(b)) for word, a, b in line] for line in timeline],
    }


def draw(url, story, jobs, width=1280, height=720, gpu=False):
    """Render (frame number, path) jobs in one headless browser."""
    with sync_playwright() as p:
        args = ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] if gpu else [
            "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"
        ]
        browser = p.chromium.launch(args=args)
        page = browser.new_page(viewport={"width": width, "height": height})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.goto(url)
        try:
            page.wait_for_function("window.ready", timeout=60000)
            page.evaluate("story => init(story)", story)
            for frame, path in jobs:
                data = page.evaluate("f => renderFrame(f)", frame)
                path.write_bytes(base64.b64decode(data.split(",")[1]))
        finally:
            if errors:
                print("PAGE ERRORS", errors[:5])
            browser.close()


def render(url, language, story, workers, width=1280, height=720, gpu=False, upscale_8k=False):
    name = f"{story['rhyme']}-{language}"
    frames = WORK / f"frames-{name}"
    shutil.rmtree(frames, ignore_errors=True)
    frames.mkdir()
    jobs = [(f, frames / f"{f:05d}.jpg") for f in range(story["frames"])]
    procs = [Process(target=draw, args=(url, story, jobs[i::workers], width, height, gpu)) for i in range(workers)]
    for proc in procs:
        proc.start()
    for proc in procs:
        proc.join()
    if any(proc.exitcode for proc in procs):
        raise RuntimeError(f"a render worker failed for {language}")
    target = video_path(story["rhyme"], language)
    crf = "18" if width >= 2560 else "20"
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", str(frames / "%05d.jpg"),
           "-i", str(WORK / f"{name}.wav")]
    if upscale_8k and (width, height) != (7680, 4320):
        cmd += ["-vf", "scale=7680:4320:flags=lanczos"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", crf,
            "-pix_fmt", "yuv420p", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000",
            "-c:a", "aac", "-b:a", "320k", "-shortest", "-movflags", "+faststart", str(target)]
    subprocess.run(cmd, check=True)
    target.with_suffix(".srt").write_text(srt(story), encoding="utf-8")
    shutil.rmtree(frames)
    print(target)


def main():
    config = load_config()
    parser = argparse.ArgumentParser()
    parser.add_argument("languages", nargs="*", help="languages from config.json (default: all)")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--rhyme", help="rhyme id from the language's catalog")
    group.add_argument("--daily", action="store_true", help="today's rhyme (the default)")
    group.add_argument("--list", action="store_true", help="list the rhymes and exit")
    parser.add_argument("--stills", help="comma separated seconds; writes work3d/stills-<rhyme>-<language>.jpg only")
    parser.add_argument("--workers", type=int, default=min(4, os.cpu_count()))
    parser.add_argument("--4k", dest="uhd4k", action="store_true", help="render native 3840x2160 4K UHD")
    parser.add_argument("--8k", dest="uhd8k", action="store_true", help="export 7680x4320 8K (Lanczos upscale from 4K)")
    parser.add_argument("--width", type=int, default=1280)
    parser.add_argument("--height", type=int, default=720)
    parser.add_argument("--gpu", action="store_true", help="use hardware GPU (D3D11) instead of SwiftShader")
    parser.add_argument("--engine", choices=("threejs", "storybook"), default="threejs",
                        help="threejs = real-time animated 3D characters (default); storybook = 2.5D illustrated")
    args = parser.parse_args()
    if args.uhd4k or args.uhd8k:
        args.width, args.height = 3840, 2160
    languages = args.languages or list(config["languages"])
    unknown = set(languages) - set(config["languages"])
    if unknown:
        parser.error(f"unknown language: {', '.join(unknown)}")
    if args.list:
        for language in languages:
            today = daily_id(language=language)
            print(f"== {language}")
            for day, rhyme in enumerate(load_rhymes(language), 1):
                mark = "  <- today" if rhyme["id"] == today else ""
                print(f"{day}. {rhyme['id']:<15} {rhyme[language]['title']}{mark}")
        return
    rhymes = {name: find(args.rhyme or daily_id(language=name), name) for name in languages}
    WORK.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    page_name = "storybook.html" if args.engine == "storybook" else "index.html"
    url = f"http://127.0.0.1:{server.server_port}/web3d/{page_name}?w={args.width}&h={args.height}"

    tts = None
    if any(config["languages"][name].get("engine") is None for name in languages):
        tts = Kokoro(str(MODELS / "kokoro-v1.0.onnx"), str(MODELS / "voices-v1.0.bin"))
    for language, rhyme in rhymes.items():
        story = prepare(tts, rhyme, language, config["languages"][language])
        if args.stills:
            times = [float(x) for x in args.stills.split(",")]
            jobs = [(min(int(t * FPS), story["frames"] - 1), WORK / f"still-{i}.jpg") for i, t in enumerate(times)]
            draw(url, story, jobs, args.width, args.height, args.gpu)
            sheet = Image.new("RGB", (1280, 360 * ((len(jobs) + 1) // 2)))
            for i, (_, path) in enumerate(jobs):
                sheet.paste(Image.open(path).resize((640, 360)), (i % 2 * 640, i // 2 * 360))
            target = WORK / f"stills-{rhyme['id']}-{language}.jpg"
            sheet.save(target, quality=92)
            print(target)
        else:
            render(url, language, story, args.workers, args.width, args.height, args.gpu, args.uhd8k)


if __name__ == "__main__":
    main()
