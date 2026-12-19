from __future__ import annotations

import time
from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from less_ml.backends import DOCLING, INDIC_TTS, KOKORO, RERANKER, WHISPER
from less_ml.config import Settings
from less_ml.main import create_app
from less_ml.registry import ModelProvider
from less_ml.schemas import Block, Page, ParseMetadata, ParseResponse


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


class FakeParser:
    def parse(self, data: bytes, filename: str, mime_type: str) -> ParseResponse:
        return ParseResponse(
            pages=[
                Page(number=1, blocks=[Block(kind="heading", text="Fake", level=1)]),
                Page(number=2, blocks=[Block(kind="paragraph", text=filename)]),
            ],
            metadata=ParseMetadata(title="Fake", page_count=2, mime_type=mime_type),
        )


class FakeReranker:
    def score(self, query: str, documents: list[str]) -> list[float]:
        q = set(query.lower().split())
        return [len(q & set(d.lower().split())) / (len(q) or 1) for d in documents]


class FakeStt:
    def transcribe(self, audio: bytes, filename: str, language: str | None) -> tuple[str, str]:
        return f"heard {len(audio)} bytes", language or "en"


class FakeTts:
    sleep = 0.0

    def synthesize(self, text: str, language: str, style: str = "professional") -> tuple[Any, int]:
        time.sleep(self.sleep)
        return [0.0, 0.5, -0.5, 1.0] * 100, 16_000


def fake_providers(missing: frozenset[str] = frozenset()) -> list[ModelProvider]:
    def mods(name: str) -> tuple[str, ...]:
        return ("less_ml_definitely_missing_module",) if name in missing else ()

    return [
        ModelProvider(DOCLING, "parse", FakeParser, required_modules=mods(DOCLING)),
        ModelProvider(RERANKER, "rerank", FakeReranker, required_modules=mods(RERANKER)),
        ModelProvider(WHISPER, "voice", FakeStt, required_modules=mods(WHISPER)),
        ModelProvider(KOKORO, "voice", FakeTts, required_modules=mods(KOKORO)),
        ModelProvider(INDIC_TTS, "voice", FakeTts, required_modules=mods(INDIC_TTS)),
    ]


def make_settings(**overrides: Any) -> Settings:
    return Settings(_env_file=None, device="cpu", **overrides)  # type: ignore[call-arg]


@pytest.fixture
def client() -> Iterator[TestClient]:
    app = create_app(make_settings(), fake_providers(), configure_logs=False)
    with TestClient(app) as c:
        yield c
