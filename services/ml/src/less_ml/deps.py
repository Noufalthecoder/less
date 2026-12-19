"""Shared request helpers."""

from __future__ import annotations

from dataclasses import dataclass

from fastapi import Request, UploadFile

from less_ml.config import Settings
from less_ml.errors import BadInputError, PayloadTooLargeError
from less_ml.registry import Limiter, ModelRegistry


@dataclass
class AppState:
    settings: Settings
    registry: ModelRegistry
    limiters: dict[str, Limiter]


def get_state(request: Request) -> AppState:
    state: AppState = request.app.state.ml
    return state


async def read_upload(upload: UploadFile, max_bytes: int) -> bytes:
    chunks: list[bytes] = []
    total = 0
    while chunk := await upload.read(1024 * 1024):
        total += len(chunk)
        if total > max_bytes:
            raise PayloadTooLargeError(f"file exceeds {max_bytes // (1024 * 1024)} MB limit")
        chunks.append(chunk)
    if total == 0:
        raise BadInputError("uploaded file is empty")
    return b"".join(chunks)
