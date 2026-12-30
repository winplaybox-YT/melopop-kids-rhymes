"""Post a highlight reel (reel.py) to the Facebook Page and the Instagram account.

python3 upload_meta.py english [--rhyme ID] [--video FILE] [--buffer-days 2] [--dry-run]

Needs META_PAGE_ACCESS_TOKEN; without it nothing is posted and the run still succeeds.
META_FB_PAGE_ID and META_IG_USER_ID override the default accounts. With --buffer-days the Facebook
reel is scheduled for the YouTube publish time; Instagram's API cannot schedule, so it posts at once.
META_REEL_PUBLIC_URL makes Instagram fetch the reel from that URL instead of receiving the file.
"""

import argparse
import os
import time
from datetime import datetime
from pathlib import Path

import requests

import seo
from catalog import daily_id, find, load_config
from reel import reel_path
from upload import check, publish_time

GRAPH = "https://graph.facebook.com/v21.0"
IG_UPLOAD = "https://rupload.facebook.com/ig-api-upload/v21.0"
FB_PAGE_ID = "61598471690828"
IG_USER_ID = "17841412248635894"
POLLS = 30
COVER_MS = 6000


def upload_file(url, video, token, session):
    data = Path(video).read_bytes()
    check(session.post(url, data=data, timeout=600, headers={
        "Authorization": f"OAuth {token}", "offset": "0", "file_size": str(len(data)),
    }), "sending the reel")


def post_facebook(video, title, description, page_id, token, publish_at=None, session=requests):
    """Publish a Page reel now, or schedule it for `publish_at` (ISO UTC). Returns the video id."""
    auth = {"Authorization": f"Bearer {token}"}
    url = f"{GRAPH}/{page_id}/video_reels"
    started = check(session.post(url, data={"upload_phase": "start"}, headers=auth, timeout=60),
                    "starting the Facebook reel").json()
    upload_file(started["upload_url"], video, token, session)
    finish = {"upload_phase": "finish", "video_id": started["video_id"], "title": title,
              "description": description, "video_state": "PUBLISHED"}
    if publish_at:
        when = datetime.fromisoformat(publish_at.replace("Z", "+00:00"))
        finish.update(video_state="SCHEDULED", scheduled_publish_time=int(when.timestamp()))
    check(session.post(url, data=finish, headers=auth, timeout=60), "publishing the Facebook reel")
    return started["video_id"]


def post_instagram(video, text, user_id, token, video_url=None, session=requests, sleep=time.sleep):
    """Publish an Instagram reel now. Returns the media id."""
    auth = {"Authorization": f"Bearer {token}"}
    source = {"video_url": video_url} if video_url else {"upload_type": "resumable"}
    container = check(session.post(f"{GRAPH}/{user_id}/media", headers=auth, timeout=60,
                                   data={"media_type": "REELS", "caption": text, "thumb_offset": COVER_MS, **source}),
                      "creating the Instagram reel").json()
    if not video_url:
        upload_file(container.get("uri") or f"{IG_UPLOAD}/{container['id']}", video, token, session)
    for _ in range(POLLS):
        status = check(session.get(f"{GRAPH}/{container['id']}", params={"fields": "status_code,status"},
                                   headers=auth, timeout=60), "checking the Instagram reel").json()
        if status["status_code"] == "FINISHED":
            break
        if status["status_code"] in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"Instagram could not process the reel: {status.get('status')}")
        sleep(10)
    else:
        raise RuntimeError("Instagram was still processing the reel after 5 minutes")
    return check(session.post(f"{GRAPH}/{user_id}/media_publish", data={"creation_id": container["id"]},
                              headers=auth, timeout=60), "publishing the Instagram reel").json()["id"]


def first_comment(post_id, message, token, session=requests):
    """The account's own comment under its new post. A failure is only a warning."""
    try:
        check(session.post(f"{GRAPH}/{post_id}/comments", data={"message": message}, timeout=60,
                           headers={"Authorization": f"Bearer {token}"}), "first comment")
    except (RuntimeError, requests.RequestException) as error:
        print(f"::warning::{error}")


def main(argv=None, env=os.environ, session=requests):
    config = load_config()
    parser = argparse.ArgumentParser()
    parser.add_argument("language", choices=config["languages"])
    parser.add_argument("--rhyme", help="rhyme id from the language's catalog (default: the buffer day's)")
    parser.add_argument("--video", type=Path, help="default: the file reel.py writes")
    parser.add_argument("--buffer-days", type=int, default=0, help="schedule the Facebook reel N days ahead")
    parser.add_argument("--dry-run", action="store_true", help="print what would be posted, send nothing")
    args = parser.parse_args(argv)

    rhyme = find(args.rhyme or daily_id(buffer_days=args.buffer_days, language=args.language), args.language)
    video = args.video or reel_path(rhyme["id"], args.language)
    text = seo.reel_caption(rhyme, args.language)
    page_id = env.get("META_FB_PAGE_ID") or FB_PAGE_ID
    user_id = env.get("META_IG_USER_ID") or IG_USER_ID
    publish_at = publish_time(args.language, args.buffer_days)

    if args.dry_run:
        print(f"DRY RUN -> Facebook Page {page_id} ({publish_at or 'now'}), Instagram {user_id} (now)")
        print(f"reel: {video} ({'found' if video.is_file() else 'not rendered'})")
        print(text)
        return
    if not seo.ready(config["languages"][args.language]["youtube"]):
        print(f"::notice::the {args.language} channel is not set up in config.json: nothing posted")
        return
    token = env.get("META_PAGE_ACCESS_TOKEN")
    if not token:
        print("::notice::META_PAGE_ACCESS_TOKEN is not set: nothing posted to Facebook or Instagram")
        return
    if not video.is_file():
        parser.error(f"no such reel: {video}")

    failures = []
    posts = {
        "Facebook": lambda: post_facebook(video, rhyme[args.language]["title"], text, page_id, token,
                                          publish_at, session),
        "Instagram": lambda: post_instagram(video, text, user_id, token, env.get("META_REEL_PUBLIC_URL"),
                                            session),
    }
    for name, post in posts.items():
        try:
            post_id = post()
        except (RuntimeError, requests.RequestException) as error:
            failures.append(f"{name}: {error}")
            continue
        print(f"{name} reel posted: {post_id}")
        # a scheduled Facebook reel is not public yet, so it cannot be commented on
        if not (name == "Facebook" and publish_at):
            first_comment(post_id, seo.FIRST_COMMENT[args.language], token, session)
    if failures:
        raise SystemExit("\n".join(failures))


if __name__ == "__main__":
    main()
