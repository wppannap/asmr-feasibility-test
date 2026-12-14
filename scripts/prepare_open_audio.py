#!/usr/bin/env python3
"""Trim, loudness-normalise, and envelope the opening Soundbath clip.

Reads a local mp3 (no network). Writes web/audio/asmr_open.mp3 and
web/data/asmr_open_envelope.json. Stops if ffmpeg is not installed.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT_MP3 = ROOT / "web" / "audio" / "asmr_open.mp3"
OUT_JSON = ROOT / "web" / "data" / "asmr_open_envelope.json"
MAX_SECONDS = 90.0
FADE_S = 1.25
TARGET_I = -19.0
# Loudnorm true peak is set under the ceiling: MP3 encoding lifts it to about −1.5 dBTP.
TARGET_TP = -2.0
MAX_BYTES = int(2.5 * 1024 * 1024)
BINS = 720
BITRATES = (128, 112, 96, 80, 64)


def require_ffmpeg() -> None:
    if shutil.which("ffmpeg") and shutil.which("ffprobe"):
        return
    print("ffmpeg is missing. Install it, then rerun this script:")
    print("  brew install ffmpeg")
    sys.exit(1)


def run(cmd: list[str], quiet: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        cmd,
        check=True,
        text=True,
        capture_output=True,
    )


def probe_duration(path: Path) -> float:
    out = run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ]
    )
    return float(out.stdout.strip())


def measure_loudnorm(src: Path, seconds: float) -> dict[str, str]:
    proc = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(src),
            "-t",
            f"{seconds:.3f}",
            "-af",
            f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA=11:print_format=json",
            "-f",
            "null",
            "-",
        ],
        text=True,
        capture_output=True,
        check=False,
    )
    blob = proc.stderr or ""
    match = re.search(r"\{\s*\"input_i\"[\s\S]*?\}", blob)
    if not match:
        raise RuntimeError("loudnorm measurement failed:\n" + blob[-800:])
    data = json.loads(match.group(0))
    return {
        "measured_I": str(data["input_i"]),
        "measured_TP": str(data["input_tp"]),
        "measured_LRA": str(data["input_lra"]),
        "measured_thresh": str(data["input_thresh"]),
        "offset": str(data["target_offset"]),
    }


def encode(src: Path, seconds: float, measured: dict[str, str], bitrate: int) -> None:
    fade_out = max(0.0, seconds - FADE_S)
    fade = min(FADE_S, seconds / 2.0)
    loud = (
        f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA=11:"
        f"measured_I={measured['measured_I']}:"
        f"measured_TP={measured['measured_TP']}:"
        f"measured_LRA={measured['measured_LRA']}:"
        f"measured_thresh={measured['measured_thresh']}:"
        f"offset={measured['offset']}:linear=false"
    )
    fades = f"afade=t=in:st=0:d={fade:.3f},afade=t=out:st={fade_out:.3f}:d={fade:.3f}"
    OUT_MP3.parent.mkdir(parents=True, exist_ok=True)
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-i",
            str(src),
            "-t",
            f"{seconds:.3f}",
            "-af",
            f"{loud},{fades}",
            "-ac",
            "2",
            "-ar",
            "44100",
            "-c:a",
            "libmp3lame",
            "-b:a",
            f"{bitrate}k",
            str(OUT_MP3),
        ]
    )


def decode_mono(path: Path) -> tuple[np.ndarray, int]:
    proc = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-i",
            str(path),
            "-ac",
            "1",
            "-ar",
            "44100",
            "-f",
            "f32le",
            "-",
        ],
        check=True,
        capture_output=True,
    )
    samples = np.frombuffer(proc.stdout, dtype=np.float32).astype(np.float64)
    return samples, 44100


def envelope(samples: np.ndarray, sample_rate: int, duration_s: float) -> dict:
    n = samples.size
    if n < BINS:
        raise RuntimeError(f"decoded clip is too short ({n} samples)")
    edges = np.linspace(0, n, BINS + 1, dtype=int)
    rms = np.zeros(BINS, dtype=np.float64)
    hf = np.zeros(BINS, dtype=np.float64)
    nyquist = sample_rate / 2.0
    for i in range(BINS):
        chunk = samples[edges[i] : edges[i + 1]]
        if chunk.size == 0:
            continue
        rms[i] = float(np.sqrt(np.mean(chunk * chunk)))
        window = np.hanning(chunk.size)
        spec = np.fft.rfft(chunk * window)
        power = np.abs(spec) ** 2
        total = float(power.sum())
        if total <= 1e-12:
            continue
        freqs = np.fft.rfftfreq(chunk.size, d=1.0 / sample_rate)
        high = float(power[freqs >= min(4000.0, nyquist * 0.98)].sum())
        hf[i] = high / total
    # Keep real contrast: p5 sits low, p98 reaches full height, mild curve.
    p5 = float(np.percentile(rms, 5))
    p98 = float(np.percentile(rms, 98))
    span = p98 - p5
    if span <= 1e-8:
        rms = np.full_like(rms, 0.5)
    else:
        x = np.clip((rms - p5) / span, 0.0, 1.0)
        rms = 0.08 + 0.92 * np.power(x, 0.8)
    hf = np.clip(hf, 0.0, 1.0)
    return {
        "duration_s": round(duration_s, 3),
        "n": BINS,
        "rms": [round(float(v), 4) for v in rms],
        "hf": [round(float(v), 4) for v in hf],
    }


def main() -> None:
    require_ffmpeg()
    if len(sys.argv) != 2:
        print("Usage: python3 scripts/prepare_open_audio.py INPUT.mp3")
        sys.exit(1)
    src = Path(sys.argv[1]).expanduser().resolve()
    if not src.is_file():
        print(f"Input not found: {src}")
        sys.exit(1)
    raw = probe_duration(src)
    seconds = min(MAX_SECONDS, raw)
    if seconds <= FADE_S * 2:
        print(f"Clip is too short to fade ({seconds:.2f}s).")
        sys.exit(1)
    measured = measure_loudnorm(src, seconds)
    chosen = BITRATES[-1]
    for bitrate in BITRATES:
        encode(src, seconds, measured, bitrate)
        size = OUT_MP3.stat().st_size
        chosen = bitrate
        if size <= MAX_BYTES:
            break
    else:
        size = OUT_MP3.stat().st_size
        if size > MAX_BYTES:
            print(f"Encoded file is still {size} bytes, above {MAX_BYTES}.")
            sys.exit(1)
    duration = probe_duration(OUT_MP3)
    samples, rate = decode_mono(OUT_MP3)
    payload = envelope(samples, rate, duration)
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    levels = payload["rms"]
    print(
        f"wrote {OUT_MP3.relative_to(ROOT)} "
        f"({OUT_MP3.stat().st_size} bytes, {duration:.2f}s, {chosen} kbps)"
    )
    print(
        f"wrote {OUT_JSON.relative_to(ROOT)} n={payload['n']} "
        f"rms min={min(levels):.4f} median={float(np.median(levels)):.4f} max={max(levels):.4f}"
    )


if __name__ == "__main__":
    main()
