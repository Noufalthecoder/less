"""Audio helpers: ffmpeg decoding and WAV encoding."""

from __future__ import annotations

import io
import shutil
import struct
import subprocess
import wave
from collections.abc import Iterable
from typing import Any

from less_ml.errors import BadInputError

SAMPLE_RATE_STT = 16_000


def ffmpeg_to_pcm_f32(data: bytes, sample_rate: int = SAMPLE_RATE_STT, timeout: float = 60) -> bytes:
    """Decode any ffmpeg-readable audio (webm/ogg/wav/mp3/m4a) to mono float32 LE PCM."""
    ffmpeg = shutil.which("ffmpeg")
    if ffmpeg is None:
        raise BadInputError("ffmpeg is not installed (brew install ffmpeg)")
    proc = subprocess.run(  # noqa: S603 - fixed argv, no shell
        [
            ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error",
            "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(sample_rate), "pipe:1",
        ],
        input=data,
        capture_output=True,
        timeout=timeout,
        check=False,
    )
    if proc.returncode != 0 or not proc.stdout:
        msg = proc.stderr.decode(errors="replace").strip()[-300:]
        raise BadInputError(f"could not decode audio: {msg or 'empty output'}")
    return proc.stdout


def encode_wav(samples: Any, sample_rate: int) -> bytes:
    """Encode float samples in [-1, 1] (numpy array or iterable) as 16-bit mono WAV."""
    if hasattr(samples, "astype"):
        import numpy as np

        arr = np.clip(np.asarray(samples, dtype=np.float32).reshape(-1), -1.0, 1.0)
        pcm = (arr * 32767.0).astype("<i2").tobytes()
    else:
        values: Iterable[float] = samples
        ints = [int(max(-1.0, min(1.0, float(v))) * 32767.0) for v in values]
        pcm = struct.pack(f"<{len(ints)}h", *ints)
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sample_rate)
        w.writeframes(pcm)
    return buf.getvalue()
