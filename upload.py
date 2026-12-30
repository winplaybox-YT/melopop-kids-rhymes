"""Upload a rendered rhyme to its YouTube channel as a public, Made for Kids video.

python3 upload.py english [--rhyme ID | --daily] [--video FILE] [--dry-run]

Needs YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN (not for --dry-run).
The refresh token decides which channel receives the video.
"""

import argparse
import json
import os
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests

import seo
from catalog import daily_id, find, load_config, video_path

TOKEN_URL = "https://oauth2.googleapis.com/token"
UPLOAD_URL = "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status"
THUMBNAIL_URL = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set?uploadType=media"
CAPTIONS_URL = "https://www.googleapis.com/upload/youtube/v3/captions?uploadType=multipart&part=snippet"
PLAYLIST_ITEMS_URL = "https://www.googleapis.com/youtube/v3/playlistItems"
CREATOR_BROKER_URL = "https://creator-api.winplaybox.in/v1/pipeline/youtube-token"
CREATOR_AUDIENCE = "creator-api"
ENV = ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN")
RETRY_STATUS = {500, 502, 503, 504}
ATTEMPTS = 5
# Peak viral kids posting slots (UTC): Hindi 11:30 UTC = 17:00 IST (India post-school peak);
# English 12:30 UTC = 18:00 IST / 07:30 ET / 12:30 GMT (US breakfast + UK lunch + India evening!).
PEAK_SLOTS_UTC = {"gujarati": (11, 0), "hindi": (11, 30), "marathi": (12, 0), "english": (12, 30),
                  "tamil": (10, 30), "telugu": (11, 0), "malayalam": (11, 30), "bengali": (12, 0), "punjabi": (13, 0), "arabic": (13, 30), "portuguese": (14, 0), "spanish": (15, 0)}
# matched against the start of a rhyme id
LULLABIES = re.compile(r"lull-|habit-|man-|rock-a-bye|brahms-lullaby|hush-little|are-you-sleeping")
LEARNING = re.compile(r"abc-|phonics-|count-|counting-|adding-|taking-|zero-|rocket-countdown|color-|rainbow-colors|"
                      r"shapes?-|opp-|(big|tall|long)-and-|head-shoulders|farm-(?!er)|jungle-|ocean-|bird-|bug-|dino-|"
                      r"food-|veh-|nat-")


def publish_time(language, buffer_days):
    """When a video made today goes out (ISO UTC), or None for at once."""
    if buffer_days <= 0:
        return None
    hour, minute = PEAK_SLOTS_UTC[language]
    day = datetime.now(timezone.utc) + timedelta(days=buffer_days)
    return day.replace(hour=hour, minute=minute, second=0, microsecond=0).strftime("%Y-%m-%dT%H:%M:%SZ")


def metadata(rhyme, language, channel, publish_at=None):
    text = seo.youtube(rhyme, language)
    status = {"privacyStatus": "private", "publishAt": publish_at, "selfDeclaredMadeForKids": True} if publish_at else {
        "privacyStatus": "public", "selfDeclaredMadeForKids": True
    }
    body = {
        "snippet": {
            "title": text["title"],
            "description": text["description"],
            "tags": text["tags"],
            "categoryId": channel["category_id"],
            "defaultLanguage": channel["language"],
            "defaultAudioLanguage": channel["language"],
        },
        "status": status,
    }
    validate(body)
    return body


def validate(body):
    """YouTube's limits on the text fields."""
    snippet = body["snippet"]
    title, description = snippet["title"], snippet["description"]
    # a tag with a space counts as quoted
    tag_chars = sum(len(t) + 2 * (" " in t) for t in snippet["tags"]) + len(snippet["tags"]) - 1
    if not 0 < len(title) <= 100:
        raise ValueError(f"title must be 1-100 characters: {title!r}")
    if len(description.encode()) > 5000:
        raise ValueError("description is over 5000 bytes")
    if set("<>") & set(title + description):
        raise ValueError("title and description cannot contain < or >")
    if tag_chars > 500:
        raise ValueError(f"tags are over 500 characters for {title!r}")


def check(response, what):
    if not response.ok:
        raise RuntimeError(f"{what} failed with HTTP {response.status_code}: {response.text[:500]}")
    return response


def creator_broker_token(channel_id, env, session):
    """Fetch a short-lived YouTube access token from Creator Intelligence via GitHub OIDC (no stored YT secrets!)."""
    req_url = env.get("ACTIONS_ID_TOKEN_REQUEST_URL")
    req_tok = env.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not req_url or not req_tok:
        return None
    broker_url = env.get("CREATOR_TOKEN_BROKER_URL") or CREATOR_BROKER_URL
    aud = env.get("CREATOR_OIDC_AUDIENCE") or CREATOR_AUDIENCE
    oidc_res = check(
        session.get(f"{req_url}&audience={aud}", timeout=30, headers={"Authorization": f"Bearer {req_tok}"}),
        "GitHub OIDC token",
    )
    jwt = oidc_res.json()["value"]
    res = check(
        session.post(broker_url, timeout=60, json={"channel_id": channel_id}, headers={"Authorization": f"Bearer {jwt}"}),
        "Creator Intelligence token broker",
    )
    return res.json()["access_token"]


def access_token(env, session, channel_id=None):
    # Prefer Creator Intelligence OIDC broker when running in GitHub Actions without raw refresh tokens
    if channel_id and not env.get("YT_REFRESH_TOKEN") and env.get("ACTIONS_ID_TOKEN_REQUEST_URL"):
        tok = creator_broker_token(channel_id, env, session)
        if tok:
            return tok
    response = session.post(TOKEN_URL, timeout=60, data={
        "client_id": env["YT_CLIENT_ID"],
        "client_secret": env["YT_CLIENT_SECRET"],
        "refresh_token": env["YT_REFRESH_TOKEN"],
        "grant_type": "refresh_token",
    })
    return check(response, "token refresh").json()["access_token"]


def resume_offset(response):
    received = response.headers.get("Range")
    return int(received.rsplit("-", 1)[1]) + 1 if received else 0


def upload(video, body, env, session=requests, sleep=time.sleep, channel_id=None):
    """Resumable upload; returns the created video resource."""
    data = Path(video).read_bytes()
    auth = {"Authorization": f"Bearer {access_token(env, session, channel_id=channel_id)}"}
    started = check(session.post(UPLOAD_URL, timeout=60, json=body, headers={
        **auth, "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(len(data)),
    }), "starting the upload")
    url = started.headers["Location"]
    offset = 0
    for attempt in range(ATTEMPTS):
        headers = {**auth, "Content-Type": "video/mp4",
                   "Content-Range": f"bytes {offset}-{len(data) - 1}/{len(data)}"}
        try:
            response = session.put(url, data=data[offset:], headers=headers, timeout=600)
        except (requests.ConnectionError, requests.Timeout):
            response = None
        if response is not None and response.status_code not in RETRY_STATUS | {308}:
            return check(response, "upload").json()
        sleep(2 ** attempt)
        # ask how much arrived before sending the rest; a finished upload answers with the video
        try:
            status = session.put(url, headers={**auth, "Content-Range": f"bytes */{len(data)}"}, timeout=60)
        except (requests.ConnectionError, requests.Timeout):
            continue
        if status.status_code in (200, 201):
            return status.json()
        if status.status_code == 308:
            offset = resume_offset(status)
    raise RuntimeError(f"upload did not finish after {ATTEMPTS} attempts")


def pick_playlist(channel_cfg, rhyme, is_short=False):
    """The language's playlist ID for a video, by the kind of rhyme its id names."""
    if is_short:
        kind = "shorts"
    elif LULLABIES.match(rhyme["id"]):
        kind = "lullabies"
    elif LEARNING.match(rhyme["id"]):
        kind = "learning"
    else:
        kind = "classic"
    return channel_cfg["playlists"][kind]


def add_to_playlist(token, playlist_id, video_id, session=requests):
    body = {"snippet": {"playlistId": playlist_id, "resourceId": {"kind": "youtube#video", "videoId": video_id}}}
    check(session.post(PLAYLIST_ITEMS_URL, params={"part": "snippet"}, json=body, timeout=60,
                       headers={"Authorization": f"Bearer {token}"}), "adding to the playlist")


def add_extras(video_id, language, thumbnail, captions, env, session=requests, channel_id=None, playlist_id=None):
    """Set the thumbnail, captions and playlist that exist. A failure is a warning: the video is already up."""
    def attempt(what, url, content_type, data, **params):
        try:
            auth = {"Authorization": f"Bearer {access_token(env, session, channel_id=channel_id)}"}
            check(session.post(url, params=params, data=data, timeout=120,
                               headers={**auth, "Content-Type": content_type}), what)
            print(f"{what} added")
        except (RuntimeError, requests.RequestException) as error:
            print(f"::warning::{what} not added: {error}")

    if thumbnail.is_file():
        attempt("thumbnail", THUMBNAIL_URL, "image/jpeg", thumbnail.read_bytes(), videoId=video_id)
    if captions.is_file():
        snippet = json.dumps({"snippet": {"videoId": video_id, "language": language, "name": ""}})
        body = (f"--part\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{snippet}\r\n"
                "--part\r\nContent-Type: application/octet-stream\r\n\r\n").encode()
        attempt("captions", CAPTIONS_URL, "multipart/related; boundary=part",
                body + captions.read_bytes() + b"\r\n--part--")
    if playlist_id:
        try:
            add_to_playlist(access_token(env, session, channel_id=channel_id), playlist_id, video_id, session)
            print(f"added to playlist {playlist_id}")
        except (RuntimeError, requests.RequestException) as error:
            print(f"::warning::not added to playlist {playlist_id}: {error}")


def problems(video, channel, scheduled=False):
    """What YouTube changed compared with what was asked for."""
    found = []
    if video["snippet"]["channelId"] != channel["channel_id"]:
        found.append(f"uploaded to channel {video['snippet']['channelId']}, expected {channel['handle']} "
                     f"({channel['channel_id']}): the refresh token belongs to another channel")
    if not scheduled and video["status"]["privacyStatus"] != "public":
        found.append(f"video is {video['status']['privacyStatus']}, not public: YouTube locks uploads from "
                     "API projects that have not passed its audit")
    return found


def main(argv=None):
    config = load_config()
    parser = argparse.ArgumentParser()
    parser.add_argument("language", choices=config["languages"])
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--rhyme", help="rhyme id from the language's catalog")
    group.add_argument("--daily", action="store_true", help="today's rhyme (the default)")
    parser.add_argument("--video", type=Path, help="default: the file render3d.py writes")
    parser.add_argument("--publish-at", help="ISO UTC timestamp to schedule upload (e.g. 2027-01-03T12:00:00Z)")
    parser.add_argument("--buffer-days", type=int, default=0, help="schedule N days ahead for rolling buffer uploads")
    parser.add_argument("--dry-run", action="store_true", help="print the metadata, send nothing")
    args = parser.parse_args(argv)

    publish_at = args.publish_at or publish_time(args.language, args.buffer_days)

    rhyme = find(args.rhyme or daily_id(buffer_days=max(args.buffer_days, 0), language=args.language),
                 args.language)
    channel = config["languages"][args.language]["youtube"]
    body = metadata(rhyme, args.language, channel, publish_at=publish_at)
    video = args.video or video_path(rhyme["id"], args.language)
    playlist = pick_playlist(config["languages"][args.language], rhyme)

    if args.video or (not args.dry_run and seo.ready(channel)):
        if not video.is_file():
            parser.error(f"no such video: {video}")
    if args.dry_run:
        print(f"DRY RUN -> {channel['handle']} ({channel['channel_id']})")
        print(f"video: {video} ({'found' if video.is_file() else 'not rendered'})")
        print(f"playlist: {playlist}")
        print(json.dumps(body, ensure_ascii=False, indent=2))
        return
    if not seo.ready(channel):
        print(f"::notice::the {args.language} channel is not set up in config.json: nothing uploaded")
        return
    use_broker = bool(os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL") and not os.environ.get("YT_REFRESH_TOKEN"))
    if not use_broker:
        missing = [name for name in ENV if not os.environ.get(name)]
        if missing:
            parser.error(f"missing environment variables: {', '.join(missing)} (or run via GitHub Actions with Creator Intelligence OIDC)")

    result = upload(video, body, os.environ, channel_id=channel["channel_id"])
    print(f"uploaded https://youtu.be/{result['id']} to {channel['handle']}")
    add_extras(result["id"], channel["language"], video.with_suffix(".jpg"), video.with_suffix(".srt"),
               os.environ, channel_id=channel["channel_id"],
               playlist_id=None if playlist == "PENDING" else playlist)
    found = problems(result, channel, scheduled=bool(publish_at))
    if found:
        raise SystemExit("\n".join(found))


if __name__ == "__main__":
    main()
