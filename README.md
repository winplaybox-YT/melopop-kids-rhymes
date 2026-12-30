# MeloPop daily rhymes

Renders a 3D nursery rhyme (synthesized voice and music, three.js visuals) in 12 languages and uploads it
every day to a YouTube channel per language, as public and **Made for Kids**.

| Channel | Handle | Channel ID | Workflow | Best Viral Time |
|---|---|---|---|---|
| MeloPop Kids (English) | `@MeloPopKidsRhymes` | `UChNJQSmng8VM6HxH-cWgYrQ` | `daily-english.yml` | **12:30 UTC / 18:00 IST / 07:30 ET** (US morning + UK lunch + India evening) |
| MeloPop Hindi | `@MeloPopHindiRhymes` | `UC27Q_0KG-X-sMen6TwcTaNg` | `daily-hindi.yml` | **11:30 UTC / 17:00 IST** (India post-school peak kids TV/mobile slot) |
| MeloPop Gujarati | `PENDING` | `PENDING` | `daily-gujarati.yml` | 11:00 UTC / 16:30 IST |
| MeloPop Marathi | `PENDING` | `PENDING` | `daily-marathi.yml` | 12:00 UTC / 17:30 IST |
| MeloPop Tamil | `PENDING` | `PENDING` | `daily-tamil.yml` | 10:30 UTC / 16:00 IST |
| MeloPop Telugu | `PENDING` | `PENDING` | `daily-telugu.yml` | 11:00 UTC / 16:30 IST |
| MeloPop Malayalam | `PENDING` | `PENDING` | `daily-malayalam.yml` | 11:30 UTC / 17:00 IST |
| MeloPop Bengali | `PENDING` | `PENDING` | `daily-bengali.yml` | 12:00 UTC / 17:30 IST |
| MeloPop Punjabi | `PENDING` | `PENDING` | `daily-punjabi.yml` | 13:00 UTC / 18:30 IST |
| MeloPop Arabic | `PENDING` | `PENDING` | `daily-arabic.yml` | 13:30 UTC / 19:00 IST |
| MeloPop Portuguese | `PENDING` | `PENDING` | `daily-portuguese.yml` | 14:00 UTC / 19:30 IST |
| MeloPop Spanish | `PENDING` | `PENDING` | `daily-spanish.yml` | 15:00 UTC / 20:30 IST |

A `PENDING` channel is skipped by the schedule. A manual run still renders it (kept as a workflow artifact for
7 days) but uploads and posts nothing. Once the channel exists, fill in its `youtube` and `playlists` entries in
`config.json`, add its `YT_TOKEN_MELOPOP_<LANGUAGE>` secret and add its channel ID to the broker grant.

| Languages | Voice | Font |
|---|---|---|
| English, Hindi, Spanish, Portuguese | Kokoro (runs locally) | Baloo 2 |
| Gujarati, Marathi, Tamil, Telugu, Malayalam, Bengali, Arabic (right to left) | Edge TTS | Noto Sans Gujarati, Baloo 2, Baloo Thambi 2, Tammudu 2, Chettan 2, Da 2, Bhaijaan 2 |
| Punjabi (Edge TTS has no voice for it) | Google TTS through `gTTS` | Baloo Paaji 2 |

The default YouTube API quota (10,000 units a day) is unlikely to cover 12 daily uploads with thumbnails,
captions and playlists. Check the quota in Google Cloud Console and request more before adding channels.

- **Native catalogs:** `catalogs/<language>.json`, rhymes written in that language rather than translated, starting
  `2027-01-01`, each used once. English has 1,826 entries over 365 lyric sets (through 2031); the other languages
  have only 6 to 14 each.
- **Generated rhymes:** after a language's catalog runs out, `rhyme_generator.py` builds each day's rhyme from the
  line banks in `rhyme_banks/<language>.txt` (8 themes of 8 lines, 6 openers, 6 closers), with a new melody. It is
  free, needs no key and gives the same result for the same date, with no repeated title or verse. The verses follow
  one pattern and reuse the same lines, which YouTube may treat as repetitive content: have a native speaker review
  the banks and keep adding lines and hand-written rhymes. `python3 rhyme_generator.py hindi 500` prints one.
- **Lyrics and tunes:** a mix of traditional rhymes and new ones written for this repo, with no film songs. Traditional
  lines were typed from memory and every non-English text needs a native speaker's check, including that nothing
  is under copyright.
- **Rolling 2-Day Buffer:** Workflows pick `catalog.py <language> --buffer-days 2`, render in **4K UHD (`3840x2160`)**, and schedule YouTube uploads 2 days ahead via `publishAt` (`private` until scheduled time).
- **COPPA / Made for Kids (`selfDeclaredMadeForKids: true`):** Locked ON for every single video — legally mandatory for nursery rhymes and required to appear inside the **YouTube Kids** app.
- **Zero-Secret Auth (Creator Intelligence OIDC Broker):** `upload.py` automatically requests a short-lived YouTube access token from `https://creator-api.winplaybox.in/v1/pipeline/youtube-token` using GitHub OIDC (`audience=creator-api`). Add this grant on Creator API:
  ```
  PIPELINE_TOKEN_GRANTS=winplaybox-YT/melopop-kids-rhymes=UChNJQSmng8VM6HxH-cWgYrQ,UC27Q_0KG-X-sMen6TwcTaNg
  ```
  Local runs can still use `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, and `YT_REFRESH_TOKEN`.

## Run locally

Needs Python 3.12 and ffmpeg.

```
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python -m playwright install --with-deps chromium
./fetch_models.sh                              # ~340 MB into assets/models

python render3d.py --list
python render3d.py --daily                     # today's rhyme, all languages, into output/
python render3d.py hindi --rhyme titli-udi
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
   *Use your own OAuth credentials*, authorise the scopes `https://www.googleapis.com/auth/youtube.upload` and
   `https://www.googleapis.com/auth/youtube.force-ssl` (captions and playlists)
   and pick the **channel** (not just the Google account) in the chooser. Exchange the code and copy the
   refresh token. Repeat for the other channel.

**Before relying on the schedule:** YouTube locks videos uploaded through an API project that has not passed
its [API compliance audit](https://support.google.com/youtube/contact/yt_api_form) to private. Request the
audit for your project; `upload.py` fails the run if a video comes back private.

Then run each workflow once by hand (*Actions → Run workflow*). `dry_run` is on by default: it renders and
attaches the MP4 to the run without uploading. Untick it to upload. Running it again uploads a second copy.

## Facebook and Instagram reels

After the YouTube upload, each daily run cuts a 1080x1920 highlight (the first 30 s) with `reel.py`,
attaches it to the run and posts it with `upload_meta.py`. All languages go to the same Page and
Instagram account.

- **Facebook** schedules the reel for the same time as the YouTube video.
- **Instagram**'s API cannot schedule, so the reel is posted during the run, 2 days before the YouTube video.

Add the secret `META_PAGE_ACCESS_TOKEN`: a long-lived **Page** access token of the Page linked to the
Instagram professional account, with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
`pages_manage_engagement`, `instagram_basic`,
`instagram_content_publish` and `instagram_manage_comments`. Without it the run succeeds and posts nothing.

The account ids default to Page `61598471690828` and Instagram `17841412248635894`. If
`GET /me?fields=id,instagram_business_account` with the token shows other ids, set the Actions
variables `META_FB_PAGE_ID` and `META_IG_USER_ID`.

```
python reel.py english --rhyme twinkle         # needs the rendered video
python upload_meta.py english --rhyme twinkle --dry-run
```

Edge TTS (Microsoft Edge's read-aloud voices) and `gTTS` (Google Translate's voice, Punjabi) are free, unofficial
endpoints: they need network access, have no service guarantee and no explicit licence for commercial use.

## SEO, thumbnails and captions

- `seo.py`: YouTube title, description and tags; reel captions, hashtags and first comment. The links
  in the description come from `links` in `config.json`.
- `thumbnail.py`: 1280x720 JPEG next to the video. YouTube accepts custom thumbnails only from
  phone-verified channels; without that `upload.py` warns and carries on.
- `render3d.py` writes `.srt` captions next to the video, and `upload.py` adds them if the token allows.
- `upload.py` adds each video to its language's playlist (`playlists` in `config.json`), chosen from the
  rhyme id. Nothing uploads Shorts to YouTube yet, so the Shorts playlists stay empty.
- The accounts post one first comment on their own reel: on Instagram, and on Facebook only when the reel
  is not scheduled. YouTube turns comments off on Made for Kids videos.
- Nothing likes, comments or views automatically beyond that: fake engagement gets channels removed.

## Files

- `catalogs/`: lyrics, melody (MIDI note and beats), chords, tempo, shots, titles, descriptions, tags.
- `config.json`: brands, voices, vocal style and channel IDs.
- `audio.py`, `render3d.py`, `web3d/`: audio and video.
- `rhyme_banks/`, `rhyme_generator.py`: rhymes for the days after the catalog.
- `catalog.py`, `upload.py`: daily rotation and YouTube upload.
- `reel.py`, `upload_meta.py`: vertical highlight reel, Facebook and Instagram.

Fonts: the Baloo 2 family and Noto Sans Gujarati (SIL OFL, `assets/fonts/OFL*.txt`). three.js: MIT (`web3d/vendor/`).
