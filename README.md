# MeloPop daily rhymes

Renders a 3D nursery rhyme (Kokoro voice, synthesized music, three.js visuals) and uploads it
every day to two YouTube channels, as public and **Made for Kids**.

| Channel | Handle | Channel ID | Workflow | Time |
|---|---|---|---|---|
| MeloPop Kids (English) | `@MeloPopKidsRhymes` | `UChNJQSmng8VM6HxH-cWgYrQ` | `daily-english.yml` | 12:00 UTC / 17:30 IST |
| MeloPop Hindi | `@MeloPopHindiRhymes` | `UC27Q_0KG-X-sMen6TwcTaNg` | `daily-hindi.yml` | 10:30 UTC / 16:00 IST |

The seven rhymes in `rhymes.json` rotate by UTC weekday, Monday first. After a week they repeat:
add more before then. GitHub may start scheduled runs late.

## Run locally

Needs Python 3.12 and ffmpeg.

```
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m playwright install --with-deps chromium
./fetch_models.sh                              # ~340 MB into assets/models

python render3d.py --list
python render3d.py --daily                     # today's rhyme, both languages, into output/
python render3d.py hindi --rhyme row-boat
python render3d.py english --rhyme twinkle --stills 2,8,15   # quick preview frames
python upload.py english --rhyme twinkle --dry-run
python -m unittest discover -s tests
python branding.py                             # channel avatars and banners into branding/
```

## GitHub setup

Add these under *Settings → Secrets and variables → Actions*:

| Secret | Value |
|---|---|
| `YT_CLIENT_ID` | OAuth client ID (shared by both channels) |
| `YT_CLIENT_SECRET` | OAuth client secret (shared by both channels) |
| `YT_TOKEN_MELOPOP_KIDS` | refresh token authorised for `@MeloPopKidsRhymes` |
| `YT_TOKEN_MELOPOP_HINDI` | refresh token authorised for `@MeloPopHindiRhymes` |

To get them:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable **YouTube Data API v3**.
2. Configure the OAuth consent screen and publish the app ("In production"). Refresh tokens of an app
   left in "Testing" expire after 7 days.
3. Create an OAuth client of type **Web application** with the redirect URI
   `https://developers.google.com/oauthplayground`.
4. In the [OAuth Playground](https://developers.google.com/oauthplayground), open the settings, tick
   *Use your own OAuth credentials*, authorise the scope `https://www.googleapis.com/auth/youtube.upload`
   and pick the **channel** (not just the Google account) in the chooser. Exchange the code and copy the
   refresh token. Repeat for the other channel.

**Before relying on the schedule:** YouTube locks videos uploaded through an API project that has not passed
its [API compliance audit](https://support.google.com/youtube/contact/yt_api_form) to private. Request the
audit for your project; `upload.py` fails the run if a video comes back private.

Then run each workflow once by hand (*Actions → Run workflow*). `dry_run` is on by default: it renders and
attaches the MP4 to the run without uploading. Untick it to upload. Running it again uploads a second copy.

## Files

- `rhymes.json`: lyrics, melody (MIDI note and beats), chords, tempo, shots, titles, descriptions, tags.
- `config.json`: brands, voices, vocal style and channel IDs.
- `audio.py`, `render3d.py`, `web3d/`: audio and video.
- `catalog.py`, `upload.py`: daily rotation and YouTube upload.

Font: Baloo 2 (SIL OFL, `assets/fonts/OFL.txt`). three.js: MIT (`web3d/vendor/`).
