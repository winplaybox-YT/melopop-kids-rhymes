import contextlib
import io
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

import requests

import catalog
import upload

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


if __name__ == "__main__":
    unittest.main()
