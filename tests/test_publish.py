import contextlib
import io
import shutil
import subprocess
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest import mock

import requests

import audio
import catalog
import reel
import rhyme_generator
import seo
import thumbnail
import upload
import upload_meta

CONFIG = catalog.load_config()["languages"]
ENV = {name: "x" for name in upload.ENV}


class Response:
    def __init__(self, status, body=None, headers=None):
        self.status_code, self.body, self.headers = status, body, headers or {}
        self.ok = status < 300
        self.text = str(body)

    def json(self):
        return self.body


class Session:
    def __init__(self, *puts):
        self.puts, self.sent = list(puts), []

    def post(self, url, **kwargs):
        if url == upload.TOKEN_URL:
            return Response(200, {"access_token": "t"})
        return Response(200, headers={"Location": "https://upload.example/session"})

    def put(self, url, data=None, headers=None, timeout=None):
        self.sent.append((data, headers["Content-Range"]))
        response = self.puts.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def every_rhyme():
    return [(language, rhyme) for language in CONFIG for rhyme in catalog.load_rhymes(language)]


class CatalogTest(unittest.TestCase):
    def test_each_catalog_is_native_and_well_formed(self):
        for language, rhyme in every_rhyme():
            with self.subTest(language=language, rhyme=rhyme["id"]):
                self.assertEqual([language], [name for name in CONFIG if name in rhyme])
                lines = rhyme[language]["lines"]
                self.assertEqual(len(rhyme["melody"]), len(lines))
                self.assertEqual(len(rhyme["melody"]), len(rhyme["harmony"]))
                for line, notes, chords in zip(lines, rhyme["melody"], rhyme["harmony"]):
                    self.assertAlmostEqual(2 * len(chords.split()), sum(beats for _, beats in notes), places=2)
                    if CONFIG[language]["vocal_style"] == "sung":
                        self.assertEqual(len(notes), sum(chunk[1] for chunk in line))
        for language in CONFIG:
            ids = [r["id"] for r in catalog.load_rhymes(language)]
            self.assertEqual(len(ids), len(set(ids)))

    def test_lyrics_use_the_language_script(self):
        scripts = {"hindi": ("\u0900", "\u097f"), "gujarati": ("\u0a80", "\u0aff"), "marathi": ("\u0900", "\u097f"),
                   "tamil": ("\u0b80", "\u0bff"), "telugu": ("\u0c00", "\u0c7f"), "malayalam": ("\u0d00", "\u0d7f"),
                   "bengali": ("\u0980", "\u09ff"), "punjabi": ("\u0a00", "\u0a7f"), "arabic": ("\u0600", "\u06ff")}
        for language, (low, high) in scripts.items():
            for rhyme in catalog.load_rhymes(language):
                text = seo.lyrics(rhyme, language)
                # the danda is shared by the Indic scripts
                self.assertTrue(all(low <= c <= high or c == "\u0964" for c in text if c.isalpha()),
                                (language, rhyme["id"]))

    def test_iconic_rhymes_come_first(self):
        for language, ids in (("english", ["twinkle", "wheels-on-the-bus", "johny-johny-yes-papa"]),
                              ("hindi", ["machli-jal-ki-rani", "katputli-ghoda", "nani-ka-mor"]),
                              ("gujarati", ["chaki-ben", "ek-biladi-jadi", "nat-aav-re-varsad"]),
                              ("marathi", ["nat-ye-re-pausa", "kon-sangel", "mau-sasa"])):
            start = date(2027, 1, 1)
            self.assertEqual(ids, [catalog.daily_id(start + timedelta(days=i), language=language) for i in range(3)])

    def test_daily_rotation_honours_the_buffer(self):
        start = date(2027, 1, 1)
        for language in CONFIG:
            rhymes = catalog.load_rhymes(language)
            self.assertEqual(rhymes[2]["id"], catalog.daily_id(start, buffer_days=2, language=language))


class MetadataTest(unittest.TestCase):
    def test_every_video_is_public_and_made_for_kids(self):
        codes = {"english": "en", "hindi": "hi", "gujarati": "gu", "marathi": "mr", "tamil": "ta", "telugu": "te",
                 "malayalam": "ml", "bengali": "bn", "punjabi": "pa", "arabic": "ar", "portuguese": "pt-BR",
                 "spanish": "es"}
        for language, rhyme in every_rhyme():
                code = codes[language]
                body = upload.metadata(rhyme, language, CONFIG[language]["youtube"])
                self.assertIs(True, body["status"]["selfDeclaredMadeForKids"])
                self.assertEqual("public", body["status"]["privacyStatus"])
                self.assertEqual(code, body["snippet"]["defaultLanguage"])
                self.assertEqual("10", body["snippet"]["categoryId"])

    def test_limits(self):
        body = upload.metadata(catalog.find("twinkle"), "english", CONFIG["english"]["youtube"])
        for field, value in (("title", "x" * 101), ("description", "<b>"), ("tags", ["x" * 501])):
            with self.subTest(field=field), self.assertRaises(ValueError):
                upload.validate({**body, "snippet": {**body["snippet"], field: value}})

    def test_dry_run_needs_no_tokens_or_video(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            upload.main(["hindi", "--rhyme", "machli-jal-ki-rani", "--dry-run"])
        self.assertIn('"selfDeclaredMadeForKids": true', out.getvalue())

    def test_missing_video_is_an_error(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            upload.main(["english", "--video", "nope.mp4", "--dry-run"])


class UploadTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.video = Path(directory.name) / "v.mp4"
        self.video.write_bytes(b"0123456789")

    def test_resumes_from_what_youtube_received(self):
        session = Session(Response(503), Response(308, headers={"Range": "bytes=0-3"}), Response(200, {"id": "abc"}))
        result = upload.upload(self.video, {}, ENV, session=session, sleep=lambda s: None)
        self.assertEqual("abc", result["id"])
        self.assertEqual((b"456789", "bytes 4-9/10"), session.sent[-1])

    def test_survives_timeouts(self):
        session = Session(requests.Timeout(), requests.ConnectionError(), Response(201, {"id": "abc"}))
        result = upload.upload(self.video, {}, ENV, session=session, sleep=lambda s: None)
        self.assertEqual("abc", result["id"])

    def test_rejected_upload_is_not_retried(self):
        session = Session(Response(403, "quotaExceeded"))
        with self.assertRaisesRegex(RuntimeError, "quotaExceeded"):
            upload.upload(self.video, {}, ENV, session=session, sleep=lambda s: None)
        self.assertEqual(1, len(session.sent))

    def test_reports_wrong_channel_and_private_lock(self):
        channel = CONFIG["english"]["youtube"]
        good = {"snippet": {"channelId": channel["channel_id"]}, "status": {"privacyStatus": "public"}}
        self.assertEqual([], upload.problems(good, channel))
        bad = {"snippet": {"channelId": "UCother"}, "status": {"privacyStatus": "private"}}
        self.assertEqual(2, len(upload.problems(bad, channel)))


class ReelTest(unittest.TestCase):
    def test_overlay_is_vertical_and_leaves_the_video_band_clear(self):
        rhymes = catalog.load_rhymes()
        for language, cfg in CONFIG.items():
            rhymes = catalog.load_rhymes(language)
            longest = max(rhymes, key=lambda r: len(r[language]["title"]))
            for rhyme in (rhymes[0], longest):
                layer = reel.overlay(rhyme, language, cfg["youtube"], cfg["brand"])
                self.assertEqual((1080, 1920), layer.size)
                self.assertIsNone(layer.crop((0, 656, 1080, 1264)).getbbox())
                self.assertIsNotNone(layer.crop((0, 0, 1080, 656)).getbbox())
                self.assertIsNotNone(layer.crop((0, 1264, 1080, 1920)).getbbox())

    def test_short_video_is_not_padded(self):
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(reel, "duration", return_value=12.0), \
                mock.patch.object(reel.subprocess, "run") as run:
            reel.make_reel(Path("in.mp4"), Path(tmp) / "reels" / "out.mp4", reel.Image.new("RGBA", (1080, 1920)))
        command = run.call_args.args[0]
        self.assertEqual("12.000", command[command.index("-t") + 1])
        self.assertIn("afade=t=out:st=11.000:d=1", command)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "needs ffmpeg")
    def test_makes_a_1080x1920_reel(self):
        with tempfile.TemporaryDirectory() as tmp:
            video, target = Path(tmp) / "in.mp4", Path(tmp) / "out.mp4"
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=4",
                            "-f", "lavfi", "-i", "sine=d=4", "-pix_fmt", "yuv420p", str(video)], check=True)
            reel.make_reel(video, target, reel.Image.new("RGBA", (1080, 1920)), seconds=3)
            probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height",
                                    "-of", "csv=p=0", str(target)], check=True, capture_output=True, text=True)
            self.assertEqual(["h264,1080,1920", "aac"], probe.stdout.split())
            self.assertAlmostEqual(3, reel.duration(target), delta=0.1)


class Meta:
    """Graph API double; `fail` is a URL fragment that answers 400."""

    def __init__(self, fail=None, status="FINISHED"):
        self.fail, self.status, self.calls = fail, status, []

    def post(self, url, data=None, headers=None, timeout=None):
        self.calls.append((url, data, headers))
        if self.fail and self.fail in url:
            return Response(400, "bad token")
        return Response(200, {"video_id": "v1", "upload_url": "https://rupload.example/fb",
                              "uri": "https://rupload.example/ig", "id": "m1"})

    def get(self, url, **kwargs):
        return Response(200, {"status_code": self.status})


class MetaTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.video = Path(directory.name) / "r.mp4"
        self.video.write_bytes(b"0123456789")

    def run_main(self, session, env, *extra):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            upload_meta.main(["english", "--video", str(self.video), *extra], env=env, session=session)
        return output.getvalue()

    def test_without_a_token_nothing_is_sent_and_the_run_succeeds(self):
        session = Meta()
        self.assertIn("META_PAGE_ACCESS_TOKEN is not set", self.run_main(session, {}))
        self.assertEqual([], session.calls)

    def test_dry_run_sends_nothing(self):
        session = Meta()
        out = self.run_main(session, {"META_PAGE_ACCESS_TOKEN": "secret"}, "--dry-run")
        self.assertIn(upload_meta.FB_PAGE_ID, out)
        self.assertIn(upload_meta.IG_USER_ID, out)
        self.assertNotIn("secret", out)
        self.assertEqual([], session.calls)

    def test_facebook_is_scheduled_with_youtube_and_instagram_posts_now(self):
        session = Meta()
        self.run_main(session, {"META_PAGE_ACCESS_TOKEN": "secret", "META_FB_PAGE_ID": ""}, "--buffer-days", "2")
        urls = [url for url, _, _ in session.calls]
        self.assertEqual([f"{upload_meta.GRAPH}/{upload_meta.FB_PAGE_ID}/video_reels", "https://rupload.example/fb",
                          f"{upload_meta.GRAPH}/{upload_meta.FB_PAGE_ID}/video_reels",
                          f"{upload_meta.GRAPH}/{upload_meta.IG_USER_ID}/media", "https://rupload.example/ig",
                          f"{upload_meta.GRAPH}/{upload_meta.IG_USER_ID}/media_publish",
                          f"{upload_meta.GRAPH}/m1/comments"], urls)
        finish = session.calls[2][1]
        self.assertEqual("SCHEDULED", finish["video_state"])
        self.assertEqual(12 * 3600 + 30 * 60, finish["scheduled_publish_time"] % 86400)
        self.assertEqual("resumable", session.calls[3][1]["upload_type"])
        self.assertEqual("10", session.calls[4][2]["file_size"])
        self.assertFalse(any("secret" in url for url in urls))

    def test_public_url_replaces_the_instagram_upload(self):
        session = Meta()
        upload_meta.post_instagram(self.video, "c", "1", "t", "https://cdn.example/r.mp4", session)
        self.assertEqual("https://cdn.example/r.mp4", session.calls[0][1]["video_url"])
        self.assertEqual(2, len(session.calls))

    def test_facebook_failure_still_posts_to_instagram_then_fails(self):
        session = Meta(fail="video_reels")
        with self.assertRaisesRegex(SystemExit, "Facebook: .*bad token"):
            self.run_main(session, {"META_PAGE_ACCESS_TOKEN": "secret"})
        self.assertTrue(session.calls[-2][0].endswith("media_publish"))

    def test_instagram_processing_error_is_not_published(self):
        session = Meta(status="ERROR")
        with self.assertRaisesRegex(RuntimeError, "could not process"):
            upload_meta.post_instagram(self.video, "c", "1", "t", session=session, sleep=lambda s: None)
        self.assertFalse(any(url.endswith("media_publish") for url, _, _ in session.calls))

    def test_first_comment_on_both_when_posting_now(self):
        session = Meta()
        self.run_main(session, {"META_PAGE_ACCESS_TOKEN": "secret"})
        comments = [data["message"] for url, data, _ in session.calls if url.endswith("/comments")]
        self.assertEqual([seo.FIRST_COMMENT["english"]] * 2, comments)

    def test_refused_comment_does_not_fail_the_post(self):
        out = self.run_main(Meta(fail="/comments"), {"META_PAGE_ACCESS_TOKEN": "secret"})
        self.assertIn("::warning::first comment failed", out)


class SeoTest(unittest.TestCase):
    def test_every_rhyme_fits_youtube_limits(self):
        for language, rhyme in every_rhyme():
                cfg = CONFIG[language]
                snippet = upload.metadata(rhyme, language, cfg["youtube"])["snippet"]  # validates lengths
                self.assertIn(cfg["brand"], snippet["title"])
                self.assertIn(seo.lyrics(rhyme, language), snippet["description"])
                self.assertEqual(seo.ready(cfg["youtube"]), "sub_confirmation=1" in snippet["description"])
                self.assertNotIn("PENDING", snippet["description"] + seo.reel_caption(rhyme, language))
                self.assertEqual(len(snippet["tags"]), len({t.casefold() for t in snippet["tags"]}))
                hashtags = [w for w in seo.reel_caption(rhyme, language).split() if w.startswith("#")]
                self.assertTrue(8 <= len(hashtags) <= 10, hashtags)

    def test_long_titles_and_tags_are_cut_to_fit(self):
        rhyme = {"english": {"title": "x" * 80, "tags": [f"tag number {i:03}" for i in range(60)]}}
        self.assertEqual("x" * 80 + " | MeloPop Kids", seo.title(rhyme, "english", "MeloPop Kids"))
        tags = seo.tags(rhyme, "english")
        self.assertLessEqual(sum(len(t) + 2 * (" " in t) for t in tags) + len(tags) - 1, 500)


class ThumbnailTest(unittest.TestCase):
    def test_small_1280x720_jpeg_from_a_4k_frame(self):
        frame = thumbnail.Image.effect_noise((3840, 2160), 90).convert("RGB")
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "t.jpg"
            for brand, title in (("MeloPop Kids", "Little River Flows On (Dance Edition)"),
                                 ("MeloPop Hindi", "कल कल बहती नदी"),
                                 ("MeloPop Gujarati", "મેં એક બિલાડી પાળી છે")):
                font = CONFIG[brand.split()[1].lower().replace("kids", "english")].get("font")
                thumbnail.save(thumbnail.compose(frame, title, brand, font), target)
                with thumbnail.Image.open(target) as image:
                    self.assertEqual(("JPEG", (1280, 720)), (image.format, image.size))
                self.assertLess(target.stat().st_size, 2_000_000)


class CaptionsTest(unittest.TestCase):
    def test_srt_from_the_lyric_timings(self):
        story = {"intro": "Hello!", "outro": "Bye!", "starts": [2.0, 4.5], "total": 3605.25,
                 "timeline": [[("Twinkle,", 2.0, 2.5), ("star", 2.5, 4.0004)]]}
        self.assertEqual("1\n00:00:00,000 --> 00:00:02,000\nHello!\n\n"
                         "2\n00:00:02,000 --> 00:00:04,000\nTwinkle, star\n\n"
                         "3\n00:00:04,500 --> 01:00:05,250\nBye!\n\n", audio.srt(story))


class ExtrasTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.jpg, self.srt = Path(directory.name) / "v.jpg", Path(directory.name) / "v.srt"

    def add(self, status):
        calls = []

        def post(url, **kwargs):
            calls.append((url, kwargs))
            return Response(200, {"access_token": "t"}) if url == upload.TOKEN_URL else Response(status, "no")

        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            upload.add_extras("abc", "hi", self.jpg, self.srt, ENV, session=mock.Mock(post=post))
        return [c for c in calls if c[0] != upload.TOKEN_URL], out.getvalue()

    def test_sends_thumbnail_and_captions(self):
        self.jpg.write_bytes(b"jpeg")
        self.srt.write_text("1\ncaption")
        calls, _ = self.add(200)
        self.assertEqual([upload.THUMBNAIL_URL, upload.CAPTIONS_URL], [url for url, _ in calls])
        self.assertEqual({"videoId": "abc"}, calls[0][1]["params"])
        self.assertIn(b'"language": "hi"', calls[1][1]["data"])
        self.assertIn(b"caption", calls[1][1]["data"])

    def test_refusal_is_only_a_warning(self):
        self.jpg.write_bytes(b"jpeg")
        self.srt.write_text("x")
        _, out = self.add(403)
        self.assertIn("::warning::thumbnail not added", out)
        self.assertIn("::warning::captions not added", out)

    def test_nothing_to_add(self):
        self.assertEqual([], self.add(200)[0])


class PlaylistTest(unittest.TestCase):
    def test_kinds_of_rhyme(self):
        playlists = CONFIG["english"]["playlists"]
        for kind, ids in (("classic", ("twinkle", "happy-birthday-song", "fest-holi-colors", "farmer-in-the-dell-y3")),
                          ("learning", ("phonics-a", "count-1-to-5", "color-red-song-y2", "farm-pig-oink",
                                        "nat-day-and-night", "jungle-koala-sleep")),
                          ("lullabies", ("lull-goodnight-moon", "habit-brush-teeth-y5", "man-thank-you",
                                         "brahms-lullaby"))):
            for rhyme_id in ids:
                with self.subTest(rhyme_id):
                    self.assertEqual(playlists[kind], upload.pick_playlist(CONFIG["english"],
                                                                           catalog.find(rhyme_id)))
        self.assertEqual(playlists["shorts"],
                         upload.pick_playlist(CONFIG["english"], catalog.find("twinkle"), is_short=True))

    def test_eight_distinct_playlists(self):
        ids = [i for cfg in CONFIG.values() for i in cfg["playlists"].values() if i != "PENDING"]
        self.assertEqual(len(ids), len(set(ids)))

    def test_dry_run_names_the_playlist(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            upload.main(["hindi", "--rhyme", "count-ginti", "--dry-run"])
        self.assertIn(f"playlist: {CONFIG['hindi']['playlists']['learning']}", out.getvalue())

    def add(self, status):
        calls = []

        def post(url, **kwargs):
            calls.append((url, kwargs))
            return Response(200, {"access_token": "t"}) if url == upload.TOKEN_URL else Response(status, "no")

        out = io.StringIO()
        missing = Path("missing")
        with contextlib.redirect_stdout(out):
            upload.add_extras("abc", "en", missing, missing, ENV, session=mock.Mock(post=post), playlist_id="PL1")
        return calls[-1], out.getvalue()

    def test_adds_the_video(self):
        (url, kwargs), _ = self.add(200)
        self.assertEqual(upload.PLAYLIST_ITEMS_URL, url)
        self.assertEqual({"part": "snippet"}, kwargs["params"])
        self.assertEqual({"playlistId": "PL1", "resourceId": {"kind": "youtube#video", "videoId": "abc"}},
                         kwargs["json"]["snippet"])

    def test_refusal_is_only_a_warning(self):
        _, out = self.add(403)
        self.assertIn("::warning::not added to playlist PL1", out)


class EdgeTtsTest(unittest.TestCase):
    CHUNKS = [("ચકીબેન", 1), ("મારી", 1)]

    def line(self, words):
        with mock.patch.object(audio, "edge_speak", return_value=(audio.np.zeros(audio.SR * 2), words)):
            return audio.speak_line(None, self.CHUNKS, CONFIG["gujarati"])[1]

    def test_word_boundaries_time_the_chunks(self):
        self.assertEqual([2400, 24000, 37200], self.line([(0.1, 0.6), (1.0, 1.5)]))

    def test_falls_back_to_word_lengths(self):
        edges = self.line([(0.0, 1.0)])
        self.assertEqual([0, 14400, 24000], edges)

    def test_retries_then_gives_up(self):
        with mock.patch.object(audio.edge_tts, "Communicate", side_effect=OSError("offline")) as service, \
                mock.patch.object(audio.time, "sleep"), self.assertRaises(OSError):
            audio.edge_speak("x", CONFIG["marathi"], 1)
        self.assertEqual(3, service.call_count)


class TwelveLanguagesTest(unittest.TestCase):
    def test_every_language_is_set_up_everywhere(self):
        self.assertEqual(12, len(CONFIG))
        workflows = catalog.ROOT / ".github" / "workflows"
        for language in CONFIG:
            with self.subTest(language):
                for table in (seo.TITLE_SUFFIXES, seo.DESCRIPTION, seo.DESCRIPTION_HASHTAGS, seo.TAGS, seo.REEL,
                              seo.REEL_HASHTAGS, seo.FIRST_COMMENT, reel.CTA, upload.PEAK_SLOTS_UTC):
                    self.assertIn(language, table)
                hour, minute = upload.PEAK_SLOTS_UTC[language]
                workflow = (workflows / f"daily-{language}.yml").read_text(encoding="utf-8")
                self.assertIn(f'cron: "{minute} {hour} * * *"', workflow)
                self.assertIn(f"language: {language}\n", workflow)

    def test_fonts_cover_every_letter(self):
        for language, rhyme in every_rhyme():
            cfg = CONFIG[language]
            face = reel.typeface(40, cfg.get("font"))
            missing = bytes(face.getmask("\U0010ffff"))
            text = seo.lyrics(rhyme, language) + rhyme[language]["title"] + reel.CTA[language] + cfg["brand"]
            for letter in {c for c in text if c.isalpha()}:
                self.assertNotEqual(missing, bytes(face.getmask(letter)), (language, rhyme["id"], letter))

    def test_voices_by_engine(self):
        kokoro = {"english": "af_heart", "hindi": "hf_alpha", "spanish": "ef_dora", "portuguese": "pf_dora"}
        for language, cfg in CONFIG.items():
            if language in kokoro:
                self.assertEqual((None, kokoro[language]), (cfg.get("engine"), cfg["voice"]))
            elif language == "punjabi":
                self.assertEqual(("gtts", "pa"), (cfg["engine"], cfg["voice"]))
            else:
                self.assertEqual("edge", cfg["engine"])
                self.assertTrue(cfg["voice"].startswith(cfg["lang"] + "-"))

    def test_google_tts_is_retried_and_changes_tempo(self):
        tone = io.BytesIO()
        audio.sf.write(tone, 0.5 * audio.np.sin(audio.np.arange(audio.SR) / 9), audio.SR, format="WAV")

        class Service:
            calls = 0

            def __init__(self, text, lang):
                pass

            def write_to_fp(self, target):
                Service.calls += 1
                if Service.calls == 1:
                    raise OSError("offline")
                target.write(tone.getvalue())

        if not shutil.which("ffmpeg"):
            self.skipTest("no ffmpeg")
        with mock.patch.object(audio, "gTTS", Service), mock.patch.object(audio.time, "sleep"):
            x, edges, _ = audio.speak_line(None, [("ਚੰਨ", 1)], CONFIG["punjabi"], speed=2.0)
        self.assertEqual(2, Service.calls)
        self.assertAlmostEqual(0.5, len(x) / audio.SR, delta=0.05)
        self.assertEqual(2, len(edges))


class GeneratorTest(unittest.TestCase):
    FIRST = (date(2032, 1, 1) - catalog.START_DATE).days  # past every catalog
    LAST = (date(2035, 12, 31) - catalog.START_DATE).days

    def test_each_day_after_the_catalog_is_new(self):
        for language, cfg in CONFIG.items():
            with self.subTest(language):
                sung = cfg["vocal_style"] == "sung"
                rhymes = [rhyme_generator.generate(language, day, sung) for day in range(self.FIRST, self.LAST + 1)]
                self.assertGreater(len(rhymes), 1400)
                self.assertEqual(len(rhymes), len({r["id"] for r in rhymes}))
                self.assertEqual(len(rhymes), len({r[language]["title"] for r in rhymes}))
                self.assertEqual(len(rhymes), len({str(r[language]["lines"]) for r in rhymes}))

    def test_generated_rhymes_are_well_formed(self):
        for language, cfg in CONFIG.items():
            sung = cfg["vocal_style"] == "sung"
            face = reel.typeface(40, cfg.get("font"))
            missing = bytes(face.getmask("\U0010ffff"))
            for day in range(self.FIRST, self.FIRST + 400):
                rhyme = rhyme_generator.generate(language, day, sung)
                body = rhyme[language]
                self.assertEqual(len(body["lines"]), len(rhyme["melody"]))
                self.assertEqual(len(body["lines"]), len(rhyme["harmony"]))
                for line, notes, chords in zip(body["lines"], rhyme["melody"], rhyme["harmony"]):
                    self.assertEqual(8, sum(beats for _, beats in notes), rhyme["id"])
                    self.assertEqual(4, len(chords.split()))
                    if sung:
                        self.assertEqual(len(notes), sum(count for _, count in line), rhyme["id"])
                self.assertLessEqual(len(seo.title(rhyme, language, cfg["brand"])), 100)
            for name in rhyme_generator.THEMES:
                text = " ".join(line for _, line in rhyme_generator.bank(language)[name])
                for letter in {c for c in text if c.isalpha()}:
                    self.assertNotEqual(missing, bytes(face.getmask(letter)), (language, name, letter))

    def test_banks_are_complete(self):
        for language in CONFIG:
            bank = rhyme_generator.bank(language)
            self.assertEqual(set(rhyme_generator.THEMES), set(bank["labels"]))
            for theme in rhyme_generator.THEMES:
                self.assertEqual(8, len({name for name, _ in bank[theme]}), (language, theme))
                self.assertEqual(8, len({line for _, line in bank[theme]}), (language, theme))
            self.assertEqual(6, len(set(bank["openers"])))
            self.assertEqual(6, len(set(bank["closers"])))

    def test_catalog_serves_hand_written_rhymes_first(self):
        for language in CONFIG:
            with self.subTest(language):
                static = catalog.load_rhymes(language)
                on = lambda i: catalog.daily_id(catalog.START_DATE + timedelta(days=i), language=language)
                self.assertEqual(static[-1]["id"], on(len(static) - 1))
                made = on(len(static))
                self.assertRegex(made, f"-gen-{len(static)}$")
                self.assertEqual(made, catalog.find(made, language)["id"])
                self.assertEqual(catalog.find(made, language), catalog.find(made, language))
                with self.assertRaises(SystemExit):
                    catalog.find(f"farm-nothing-gen-{len(static)}", language)

    def test_each_theme_goes_to_its_playlist(self):
        playlists = CONFIG["english"]["playlists"]
        kinds = {"animals": "learning", "colors": "learning", "numbers": "learning", "fruits": "learning",
                 "vehicles": "learning", "nature": "learning", "habits": "lullabies", "bedtime": "lullabies"}
        for day in range(self.FIRST, self.FIRST + len(kinds)):
            theme = list(rhyme_generator.THEMES)[day % len(kinds)]
            rhyme = rhyme_generator.generate("english", day, sung=True)
            self.assertEqual(playlists[kinds[theme]], upload.pick_playlist(CONFIG["english"], rhyme), theme)

    def test_upload_dry_run_of_a_generated_rhyme(self):
        for language in CONFIG:
            with self.subTest(language):
                made = catalog.daily_id(date(2040, 5, 17), language=language)
                rhyme = catalog.find(made, language)
                out = io.StringIO()
                with mock.patch("sys.argv", ["upload.py", language, "--rhyme", made, "--dry-run"]), \
                        contextlib.redirect_stdout(out):
                    upload.main()
                self.assertIn(rhyme[language]["title"], out.getvalue())


class PendingChannelTest(unittest.TestCase):
    def test_nothing_is_sent_for_a_channel_without_id(self):
        for language, cfg in CONFIG.items():
            if seo.ready(cfg["youtube"]):
                continue
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                upload.main([language])
                upload_meta.main([language], env={"META_PAGE_ACCESS_TOKEN": "x"}, session=None)
            self.assertEqual(2, out.getvalue().count("not set up"))


if __name__ == "__main__":
    unittest.main()
