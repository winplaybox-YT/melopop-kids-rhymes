"""Vocals (Kokoro; Edge TTS or Google TTS for the languages it lacks), synthesized music and lyric timing."""

import io
import subprocess
import time
from pathlib import Path

import edge_tts
import numpy as np
import pyworld
import soundfile as sf
from gtts import gTTS

ROOT = Path(__file__).parent
FPS, SR = 30, 24000

CHORDS = {"C": [48, 52, 55], "F": [53, 57, 60], "G": [55, 59, 62]}
_NOTE_MAP = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}


def chord_notes(name):
    """Dynamic chord parser supporting all major/minor/7th chords (prevents KeyError on transposed keys)."""
    if name in CHORDS:
        return CHORDS[name]
    import re
    m = re.match(r"^([A-G][#b]?)(m|7|maj7|m7|dim|sus4)?$", name.strip())
    if not m:
        return CHORDS["C"]
    root = 48 + _NOTE_MAP[m.group(1)]
    if root > 55:
        root -= 12
    qual = m.group(2) or ""
    if qual == "m":
        return [root, root + 3, root + 7]
    if qual == "m7":
        return [root, root + 3, root + 7, root + 10]
    if qual == "7":
        return [root, root + 4, root + 7, root + 10]
    if qual == "maj7":
        return [root, root + 4, root + 7, root + 11]
    if qual == "dim":
        return [root, root + 3, root + 6]
    if qual == "sus4":
        return [root, root + 5, root + 7]
    return [root, root + 4, root + 7]
INTRO_BEATS = OUTRO_BEATS = 8
# IPA vowels, with the stress and length marks that are timed as part of them.
VOWELS = set("aeiouæɐɑɒɔəɚɛɜɝɪʊʌˈˌː\u0303")


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


# ---------------------------------------------------------------- audio

def trim(x, threshold=0.01):
    loud = np.flatnonzero(np.abs(x) > threshold * np.abs(x).max())
    return x[max(loud[0] - 240, 0): loud[-1] + 720]


def edge_speak(text, cfg, speed):
    """Edge TTS audio and the (start, end) seconds of each spoken word."""
    for attempt in range(3):
        audio, words = bytearray(), []
        try:
            voice = edge_tts.Communicate(text, cfg["voice"], rate=f"{round((speed - 1) * 100):+d}%",
                                         boundary="WordBoundary")
            for message in voice.stream_sync():
                if message["type"] == "audio":
                    audio += message["data"]
                elif message["type"] == "WordBoundary":
                    start = message["offset"] / 1e7
                    words.append((start, start + message["duration"] / 1e7))
            break
        except Exception:
            if attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))
    x, sr = sf.read(io.BytesIO(bytes(audio)), dtype="float64")
    assert sr == SR and words
    return x, words


def gtts_speak(text, cfg, speed):
    """Google TTS, for Punjabi: it reports no word times and has no rate, so ffmpeg changes the tempo."""
    for attempt in range(3):
        try:
            mp3 = io.BytesIO()
            gTTS(text, lang=cfg["voice"]).write_to_fp(mp3)
            break
        except Exception:
            if attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))
    pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-af", f"atempo={speed:.3f}",
                          "-f", "f64le", "-ac", "1", "-ar", str(SR), "pipe:1"],
                         input=mp3.getvalue(), capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, dtype=np.float64)
    loud = np.flatnonzero(np.abs(x) > 0.01 * np.abs(x).max())
    return x, [(loud[0] / SR, loud[-1] / SR)]


def service_speak(text, cfg, speed):
    return (gtts_speak if cfg["engine"] == "gtts" else edge_speak)(text, cfg, speed)


def service_line(chunks, cfg, speed):
    x, words = service_speak(" ".join(c for c, _ in chunks), cfg, speed)
    if len(words) == len(chunks):
        times = [start for start, _ in words] + [words[-1][1] + 0.05]
    else:
        # the service split the words differently: share the line out by their length
        sizes = np.cumsum([0] + [len(c) for c, _ in chunks])
        times = words[0][0] + sizes / sizes[-1] * (words[-1][1] - words[0][0])
    return x, [min(int(t * SR), len(x)) for t in times], np.zeros(len(x), dtype=bool)


def speak(tts, text, cfg, speed):
    if cfg.get("engine"):
        return trim(service_speak(text, cfg, speed)[0])
    x, sr = tts.create(text, voice=cfg["voice"], speed=speed, lang=cfg["lang"])
    assert sr == SR
    return trim(np.asarray(x, dtype=np.float64))


def speak_line(tts, chunks, cfg, speed=0.85):
    """Synthesize a whole line and return it with the sample index where each chunk starts and ends."""
    def sounds(phoneme):
        return phoneme.isalpha() or phoneme in "\u0303\u02b0\u02b2"

    if cfg.get("engine"):
        return service_line(chunks, cfg, speed)
    x, sr, timings = tts.create_timed(" ".join(c for c, _ in chunks), voice=cfg["voice"], speed=speed,
                                      lang=cfg["lang"], trim=False)
    assert sr == SR and timings, "the Kokoro model must report phoneme durations (model-files-v1.1)"
    spoken = [p for p in timings if sounds(p.phoneme)]
    # espeak merges words such as "in the", so chunks are located by their share of the phonemes.
    sizes = [sum(map(sounds, tts.tokenizer.phonemize(c, cfg["lang"]))) for c, _ in chunks]
    firsts = np.rint(np.cumsum([0] + sizes[:-1]) * len(spoken) / sum(sizes)).astype(int)
    edges = [spoken[i].start for i in firsts] + [spoken[-1].end + 0.05]
    vowels = np.zeros(len(x), dtype=bool)
    for p in timings:
        if p.phoneme in VOWELS:
            vowels[int(p.start * SR):int(p.end * SR)] = True
    return np.asarray(x, dtype=np.float64), [min(int(e * SR), len(x)) for e in edges], vowels


def sing(x, edges, vowels, notes, note_seconds, counts):
    """Stretch each chunk of `x` to its note lengths and retune the voiced frames to the melody."""
    period = 5.0
    f0, t = pyworld.harvest(x, SR, frame_period=period)
    sp = pyworld.cheaptrick(x, f0, t, SR)
    ap = pyworld.d4c(x, f0, t, SR)
    src, pitch = [], []
    n = 0
    done = 0.0
    for a, b, count in zip(edges, edges[1:], counts):
        first, last = int(a / SR * 1000 / period), int(b / SR * 1000 / period)
        held = vowels[(np.arange(first, last) * period / 1000 * SR).astype(int)] & (f0[first:last] > 0)
        lengths = note_seconds[n:n + count]
        start, done = done, done + sum(lengths)
        frames = round(done * 1000 / period) - round(start * 1000 / period)
        # Only vowels are lengthened, so consonants stay crisp.
        stretch = max((frames - (~held).sum()) / max(held.sum(), 1), 0.8)
        positions = np.concatenate([[0], np.cumsum(np.where(held, stretch, 1.0))])
        at = (np.arange(frames) + 0.5) * positions[-1] / frames
        src.extend(first + np.clip(np.interp(at, positions, np.arange(len(positions))).astype(int),
                                   0, len(held) - 1))
        ends = np.cumsum(lengths) * frames / sum(lengths)
        idx = np.minimum(np.searchsorted(ends, np.arange(frames), side="right"), count - 1)
        pitch.extend(hz(notes[n + i]) for i in idx)
        n += count
    src = np.array(src)
    pitch = np.convolve(np.pad(pitch, 4, mode="edge"), np.ones(9) / 9, mode="valid")
    vibrato = 2 ** (0.18 * np.sin(2 * np.pi * 5.5 * np.arange(len(src)) * period / 1000) / 12)
    new_f0 = np.where(f0[src] > 0, pitch * vibrato, 0.0)
    return pyworld.synthesize(new_f0, np.ascontiguousarray(sp[src]), np.ascontiguousarray(ap[src]), SR, period)


def tone(freq, seconds, partials, decay, attack=0.005):
    t = np.arange(int(seconds * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * decay * m ** 0.5) for m, a in partials)
    env = np.minimum(t / attack, 1) * np.minimum((seconds - t) / 0.03, 1)
    return y * env


def add(track, x, at):
    i = int(at * SR)
    n = min(len(x), len(track) - i)
    if n > 0:
        track[i:i + n] += x[:n]


def srt(story):
    """SubRip captions of a story: the intro, each sung line and the outro."""
    def stamp(seconds):
        ms = round(seconds * 1000)
        return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02},{ms % 1000:03}"

    starts = story["starts"]
    cues = [(0, starts[0], story["intro"])]
    cues += [(line[0][1], line[-1][2], " ".join(word for word, _, _ in line)) for line in story["timeline"]]
    cues.append((starts[len(story["timeline"])], story["total"], story["outro"]))
    return "".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{text}\n\n" for i, (a, b, text) in enumerate(cues, 1))


def music(total, beat, melody, harmony):
    out = np.zeros(int(total * SR))
    bell = [(1, 1.0), (2, 0.28), (3, 0.14), (4.2, 0.08)]
    marimba = [(1, 1.0), (3.98, 0.16)]
    soft = [(1, 1.0), (2, 0.22)]
    rng_shaker = np.random.default_rng(42)

    def shaker(seconds):
        n = int(seconds * SR)
        noise = rng_shaker.standard_normal(n)
        t = np.arange(n) / SR
        env = np.exp(-t * 28.0) * np.minimum(t / 0.004, 1.0)
        return noise * env

    def phrase(start, notes, chords):
        at = start
        for note, beats in notes:
            # Bright toy glockenspiel + warm marimba double
            add(out, 0.18 * tone(hz(note + 12), beat * min(max(beats * 1.7, 0.85), 3), bell, 3.0), at)
            add(out, 0.11 * tone(hz(note), beat * min(max(beats * 1.1, 0.5), 1.8), marimba, 6.5, 0.003), at)
            at += beat * beats
        for i, name in enumerate(chords.split()):
            at = start + i * 2 * beat
            chord = chord_notes(name)
            # Warm bouncy bass
            add(out, 0.18 * tone(hz(chord[0] - 12), beat * 1.6, soft, 1.8, 0.015), at)
            # Cheerful chord stab + gentle shaker groove on off-beats
            for k in (0, 1):
                for note in chord:
                    add(out, 0.036 * tone(hz(note + 12), beat * 0.85, soft, 4.2, 0.01), at + (k + 0.5) * beat)
                add(out, 0.022 * shaker(min(0.09, beat * 0.22)), at + (k + 0.5) * beat)

    def fill(start, beats, first):
        done, i = 0, first
        while done < beats:
            phrase(start + done * beat, melody[i % len(melody)], harmony[i % len(harmony)])
            done += line_beats(melody[i % len(melody)])
            i += 1

    fill(0, INTRO_BEATS, 0)
    at = INTRO_BEATS * beat
    for notes, chords in zip(melody, harmony):
        phrase(at, notes, chords)
        at += line_beats(notes) * beat
    fill(at, OUTRO_BEATS, 1)
    return out


def line_beats(notes):
    return round(sum(beats for _, beats in notes))


def build_audio(tts, rhyme, language, cfg):
    beat = 60 / rhyme["tempo_bpm"]
    repeat = rhyme.get("repeat", 1)
    melody, harmony = rhyme["melody"] * repeat, rhyme["harmony"] * repeat
    lines = rhyme[language]["lines"] * repeat
    starts = (INTRO_BEATS + np.cumsum([0] + [line_beats(notes) for notes in melody])) * beat
    total = starts[-1] + OUTRO_BEATS * beat
    voice = np.zeros(int(total * SR))

    speaking = []

    def announce(key, start):
        x = speak(tts, cfg[key].format(brand=cfg["brand_spoken"]), cfg, 0.92)
        room = INTRO_BEATS * beat - 0.5
        if len(x) / SR > room:
            x = speak(tts, cfg[key].format(brand=cfg["brand_spoken"]), cfg, 0.92 * len(x) / SR / room * 1.03)
        add(voice, x / np.abs(x).max() * 0.85, start + 0.4)
        speaking.append((start + 0.4, start + 0.4 + len(x) / SR))

    announce("intro", 0)
    timeline = []
    for li, (line, notes) in enumerate(zip(lines, melody)):
        at, room = starts[li], starts[li + 1] - starts[li]
        sung = cfg["vocal_style"] == "sung"
        # A chunk is a word, or [word, number of notes it is sung over, optional pronunciation].
        words = [[c, 1] if isinstance(c, str) else c for c in line]
        chunks = [(c[-1] if len(c) == 3 else c[0], c[1]) for c in words]
        counts = [count for _, count in chunks]
        x, edges, vowels = speak_line(tts, chunks, cfg)
        if sung:
            assert sum(counts) == len(notes), f"{rhyme['id']} {language} line {li + 1}: words and notes differ"
            durations = [beats * beat for _, beats in notes]
            durations[-1] += room - sum(durations)
            x = sing(x, edges, vowels, [note for note, _ in notes], durations, counts)
            note_starts = at + np.concatenate([[0], np.cumsum(durations)])
            times = note_starts[np.cumsum([0] + counts)]
        else:
            length = (edges[-1] - edges[0]) / SR
            if length > room:
                x, edges, vowels = speak_line(tts, chunks, cfg, 0.85 * length / room * 1.05)
            x = x[edges[0]:edges[-1]]
            times = at + (np.array(edges) - edges[0]) / SR
            assert len(x) / SR <= room, f"{rhyme['id']} {language} line {li + 1} is too long for the tempo"
        add(voice, x / np.abs(x).max() * 0.8, at)
        timeline.append([(word[0], times[i], times[i + 1]) for i, word in enumerate(words)])
    announce("outro", starts[-1])

    backing = music(total, beat, melody, harmony)
    window = int(0.15 * SR)
    loudness = np.convolve(np.abs(voice), np.ones(window) / window, mode="same")
    duck = 1 - 0.55 * np.clip(loudness / 0.08, 0, 1)
    mix = voice + 0.6 * backing * duck
    fade = int(0.6 * SR)
    mix[-fade:] *= np.linspace(1, 0, fade)
    mix *= 0.93 / np.abs(mix).max()
    return mix, voice, timeline, speaking, total, beat, starts
