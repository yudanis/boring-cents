#!/usr/bin/env python3
"""Neural narration worker for the Daily Motive video maker (Kokoro-82M ONNX).

Reads a JSON batch file of narration jobs, synthesises each one locally with
Kokoro and writes 24 kHz mono 16-bit WAV files.

    python scripts/tts_kokoro.py --batch jobs.json --voice af_heart --speed 1.05

The batch file is a JSON array:
    [{"text": "It starts with a $12 slime.", "out": "/abs/path/scene-02.wav"}, ...]

Normally you do not call this directly — `scripts/narrate.mjs` builds the batch.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
import wave
from pathlib import Path

import numpy as np

DEFAULT_MODEL = Path("models/kokoro/kokoro-v1.0.onnx")
DEFAULT_VOICES = Path("models/kokoro/voices-v1.0.bin")

# "$12" / "$25," etc.  Kokoro's phonemiser otherwise expands "$12" to
# "dollar twelve", which sounds wrong — normalise to spoken words first.
CURRENCY_RE = re.compile(r"\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)")


def normalize_text(text: str) -> str:
    """Turn written numbers/symbols into forms the phonemiser reads naturally."""
    out: list[str] = []
    pos = 0
    for m in CURRENCY_RE.finditer(text):
        out.append(text[pos : m.start()])
        number = m.group(1)
        tail = text[m.end() :]
        next_char = tail.lstrip()[:1]
        # "a $12 slime" -> "a 12 dollar slime" (attributive singular)
        # "save $25, and" -> "save 25 dollars, and" (plural amount)
        if next_char.isalpha() or number.replace(",", "") in {"1", "1.0"}:
            out.append(f"{number} dollar")
        else:
            out.append(f"{number} dollars")
        pos = m.end()
    out.append(text[pos:])
    result = "".join(out)
    result = result.replace("%", " percent")
    return result


def write_wav(path: Path, samples: np.ndarray, sample_rate: int) -> float:
    """Peak-normalise, add tiny fades and write a 16-bit PCM WAV. Returns seconds."""
    audio = np.asarray(samples, dtype=np.float32).reshape(-1)
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 0:
        audio = audio / peak * 0.9
    # 6 ms fade-in / 12 ms fade-out to avoid clicks at clip boundaries.
    fade_in = min(len(audio), int(sample_rate * 0.006))
    fade_out = min(len(audio), int(sample_rate * 0.012))
    if fade_in > 0:
        audio[:fade_in] *= np.linspace(0.0, 1.0, fade_in, dtype=np.float32)
    if fade_out > 0:
        audio[-fade_out:] *= np.linspace(1.0, 0.0, fade_out, dtype=np.float32)
    pcm = np.clip(audio * 32767.0, -32768, 32767).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(sample_rate)
        wav.writeframes(pcm.tobytes())
    return len(pcm) / float(sample_rate)


def main() -> int:
    parser = argparse.ArgumentParser(description="Kokoro neural TTS batch worker")
    parser.add_argument("--batch", help="JSON file with [{text, out}, ...] (not needed for --list-voices)")
    parser.add_argument("--voice", default="af_heart")
    parser.add_argument("--speed", type=float, default=1.05)
    parser.add_argument("--lang", default="en-us")
    parser.add_argument("--model", default=str(DEFAULT_MODEL))
    parser.add_argument("--voices", default=str(DEFAULT_VOICES))
    parser.add_argument("--list-voices", action="store_true")
    parser.add_argument("--dry-phonemes", action="store_true", help="Print phonemes instead of synthesising")
    args = parser.parse_args()

    model_path = Path(args.model)
    voices_path = Path(args.voices)
    if not model_path.exists() or not voices_path.exists():
        print(
            f"Kokoro model files missing ({model_path}, {voices_path}).\n"
            "Run `bash scripts/setup-tts.sh` first.",
            file=sys.stderr,
        )
        return 1

    from kokoro_onnx import Kokoro

    t0 = time.time()
    kokoro = Kokoro(str(model_path), str(voices_path))

    if args.list_voices:
        print(" ".join(kokoro.get_voices()))
        return 0

    if not args.batch:
        parser.error("--batch is required unless --list-voices is used")
    jobs = json.loads(Path(args.batch).read_text(encoding="utf-8"))
    if not isinstance(jobs, list):
        print("Batch file must contain a JSON array.", file=sys.stderr)
        return 1

    if args.dry_phonemes:
        for job in jobs:
            text = normalize_text(job["text"])
            print(f"[{job.get('id', '?')}] {text}")
            print(f"    -> {kokoro.tokenizer.phonemize(text, args.lang)}")
        return 0

    print(f"Kokoro loaded in {time.time() - t0:.1f}s · voice={args.voice} · speed={args.speed}", flush=True)
    for job in jobs:
        text = normalize_text(job["text"])
        out = Path(job["out"])
        t1 = time.time()
        samples, sample_rate = kokoro.create(
            text,
            voice=args.voice,
            speed=args.speed,
            lang=args.lang,
            sentence_pause=0.17,
            clause_pause=0.06,
        )
        seconds = write_wav(out, samples, sample_rate)
        print(
            f"  {job.get('id', out.stem)}: {seconds:.2f}s audio "
            f"({time.time() - t1:.1f}s synth, {sample_rate} Hz)",
            flush=True,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
