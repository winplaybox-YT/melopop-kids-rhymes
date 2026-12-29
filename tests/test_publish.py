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

import catalog
import reel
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


class CatalogTest(unittest.TestCase):
    def test_a_week_of_rhymes(self):
        rhymes = catalog.load_rhymes()
        self.assertGreaterEqual(len(rhymes), 365)
        self.assertEqual(len(rhymes), len({r["id"] for r in rhymes}))
        for rhyme in rhymes:
            for i, (notes, chords) in enumerate(zip(rhyme["melody"], rhyme["harmony"])):
                with self.subTest(rhyme=rhyme["id"], line=i + 1):
                    self.assertAlmostEqual(2 * len(chords.split()), sum(beats for _, beats in notes), places=2)
                    self.assertEqual(len(notes), sum(chunk[1] for chunk in rhyme["english"]["lines"][i]))
            for part in ("english", "hindi"):
                self.assertEqual(len(rhyme["melody"]), len(rhyme[part]["lines"]))
            self.assertEqual(len(rhyme["melody"]), len(rhyme["harmony"]))

    def test_daily_rotation(self):
        start = date(2027, 1, 1)
        rhymes = catalog.load_rhymes()
        ids = [catalog.daily_id(start + timedelta(days=i)) for i in range(7)]
        self.assertEqual([r["id"] for r in rhymes[:7]], ids)
        self.assertEqual(rhymes[0]["id"], catalog.daily_id(start + timedelta(days=len(rhymes))))
        self.assertEqual(catalog.daily_id(start, buffer_days=2), rhymes[2]["id"])


class MetadataTest(unittest.TestCase):
    def test_every_video_is_public_and_made_for_kids(self):
        for rhyme in catalog.load_rhymes():
            for language, code in (("english", "en"), ("hindi", "hi")):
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
            upload.main(["hindi", "--rhyme", "mary-lamb", "--dry-run"])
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
        longest = max(rhymes, key=lambda r: len(r["hindi"]["title"]))
        for rhyme in (rhymes[0], longest):
            for language, cfg in CONFIG.items():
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
                          f"{upload_meta.GRAPH}/{upload_meta.IG_USER_ID}/media_publish"], urls)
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
        self.assertTrue(session.calls[-1][0].endswith("media_publish"))

    def test_instagram_processing_error_is_not_published(self):
        session = Meta(status="ERROR")
        with self.assertRaisesRegex(RuntimeError, "could not process"):
            upload_meta.post_instagram(self.video, "c", "1", "t", session=session, sleep=lambda s: None)
        self.assertFalse(any(url.endswith("media_publish") for url, _, _ in session.calls))


if __name__ == "__main__":
    unittest.main()
