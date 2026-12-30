"""Render the YouTube avatar and banner of each channel into branding/.

python3 branding.py
"""

import base64
import functools
import http.server
import io
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

from catalog import ROOT, load_config
from render3d import Handler

OUT = ROOT / "branding"
MAX_BYTES = 4_000_000
CHANNELS = {
    "english": {
        "slug": "kids",
        "tagline": "Fun 3D Nursery Rhymes & Kids Songs!",
        "colors": {
            "glow": ["#a8f0ff", "#3d8bff", "#4b2bd0"],
            "badge": "#6a2fc0",
            "sky": {"top": "#2b4fe0", "mid": "#7f7bff", "low": "#ffb3d0"},
        },
    },
    "hindi": {
        "slug": "hindi",
        "tagline": "मज़ेदार 3D बालगीत और बच्चों के गाने!",
        "colors": {
            "glow": ["#fff3a8", "#ff9a2e", "#e8356d"],
            "badge": "#d62463",
            "sky": {"top": "#e8477a", "mid": "#ff9350", "low": "#ffe29a"},
        },
    },
    "gujarati": {
        "slug": "gujarati",
        "tagline": "મજેદાર 3D ગુજરાતી બાળગીતો!",
        "colors": {
            "glow": ["#d8ffc4", "#2fbf71", "#0b6e8f"],
            "badge": "#0e7c4a",
            "sky": {"top": "#0f8f8a", "mid": "#46c9a0", "low": "#fff0b0"},
        },
    },
    "marathi": {
        "slug": "marathi",
        "tagline": "मजेदार 3D मराठी बडबड गीते!",
        "colors": {
            "glow": ["#ffd6f2", "#c94fd8", "#5a1ea8"],
            "badge": "#8a2bb0",
            "sky": {"top": "#6b2bb5", "mid": "#d066c4", "low": "#ffd9a8"},
        },
    },
}
CHANNELS |= {
    "tamil": {
        "slug": "tamil",
        "tagline": "வண்ணமயமான 3D குழந்தைப் பாடல்கள்!",
        "colors": {**CHANNELS["english"]["colors"], "badge": "#0b7fab"},
    },
    "telugu": {
        "slug": "telugu",
        "tagline": "సరదా 3D పిల్లల పాటలు!",
        "colors": {**CHANNELS["hindi"]["colors"], "badge": "#b3541e"},
    },
    "malayalam": {
        "slug": "malayalam",
        "tagline": "രസകരമായ 3D കുട്ടിപ്പാട്ടുകൾ!",
        "colors": {**CHANNELS["gujarati"]["colors"], "badge": "#11734b"},
    },
    "bengali": {
        "slug": "bengali",
        "tagline": "মজার 3D বাংলা ছড়া!",
        "colors": {**CHANNELS["marathi"]["colors"], "badge": "#c0392b"},
    },
    "punjabi": {
        "slug": "punjabi",
        "tagline": "ਮਜ਼ੇਦਾਰ 3D ਪੰਜਾਬੀ ਬਾਲ ਗੀਤ!",
        "colors": {**CHANNELS["english"]["colors"], "badge": "#c87800"},
    },
    "arabic": {
        "slug": "arabic",
        "tagline": "أناشيد أطفال ثلاثية الأبعاد!",
        "colors": {**CHANNELS["hindi"]["colors"], "badge": "#0f6e6e"},
    },
    "portuguese": {
        "slug": "portuguese",
        "tagline": "Músicas Infantis em 3D!",
        "colors": {**CHANNELS["gujarati"]["colors"], "badge": "#1f7a2e"},
    },
    "spanish": {
        "slug": "spanish",
        "tagline": "¡Canciones Infantiles en 3D!",
        "colors": {**CHANNELS["marathi"]["colors"], "badge": "#c2185b"},
    },
}


def save(data, path):
    image = Image.open(io.BytesIO(data)).convert("RGB")
    image.save(path, optimize=True)
    if path.stat().st_size >= MAX_BYTES:
        image.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)
    print(path.relative_to(ROOT), image.size, path.stat().st_size, "bytes")


def main():
    config = load_config()
    OUT.mkdir(exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                          "--ignore-gpu-blocklist"])
        page = browser.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/web3d/brand.html")
        page.wait_for_function("window.ready", timeout=60000)
        for language, channel in CHANNELS.items():
            cfg = config["languages"][language]
            brand = cfg["brand"]
            for kind in ("avatar", "banner"):
                spec = {**channel, "kind": kind, "brand": brand, "words": brand.split(" ", 1),
                        "font": cfg.get("font"), "rtl": cfg.get("rtl", False)}
                data = page.evaluate("spec => brand(spec)", spec)
                save(base64.b64decode(data.split(",")[1]), OUT / f"melopop-{channel['slug']}-{kind}.png")
        browser.close()
    if errors:
        raise RuntimeError(errors)


if __name__ == "__main__":
    main()
