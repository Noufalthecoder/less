from __future__ import annotations

from collections.abc import Callable, Iterator
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory
from less_api.main import create_app
from less_api.mvp.state import MvpState


def client_for(
    tmp_path: Path, handler: Callable[[httpx.Request], httpx.Response]
) -> Iterator[TestClient]:
    settings = Settings(upload_dir=str(tmp_path / "uploads"))
    engine = create_engine(settings, null_pool=True)
    state = MvpState(
        settings=settings,
        engine=engine,
        sessions=create_session_factory(engine),
        http=httpx.AsyncClient(transport=httpx.MockTransport(handler)),
    )
    with TestClient(create_app(settings, state)) as c:
        yield c


def ml_ok(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/stt":
        assert b"audio" in request.content
        return httpx.Response(200, json={"text": " Does it include GST filing? ", "language": "en"})
    if request.url.path == "/tts":
        import json

        body = json.loads(request.content)
        assert body["style"] == "technical"
        return httpx.Response(200, content=b"RIFF....WAVE", headers={"content-type": "audio/wav"})
    return httpx.Response(404)


def ml_down(request: httpx.Request) -> httpx.Response:
    raise httpx.ConnectError("refused", request=request)


@pytest.fixture
def ok(tmp_path: Path) -> Iterator[TestClient]:
    yield from client_for(tmp_path, ml_ok)


@pytest.fixture
def down(tmp_path: Path) -> Iterator[TestClient]:
    yield from client_for(tmp_path, ml_down)


def test_transcribe_proxies_and_trims(ok: TestClient) -> None:
    r = ok.post(
        "/api/v1/voice/transcribe",
        data={"session_id": "sim_ses_1", "language": "en"},
        files={"file": ("audio.webm", b"fake audio bytes", "audio/webm")},
    )
    assert r.status_code == 200
    assert r.json() == {"text": "Does it include GST filing?", "language": "en"}


def test_speak_returns_wav_with_style(ok: TestClient) -> None:
    r = ok.post(
        "/api/v1/voice/speak",
        json={"session_id": "sim_ses_1", "text": "Nine modules.", "style": "technical"},
    )
    assert r.status_code == 200
    assert r.headers["content-type"] == "audio/wav"
    assert r.content.startswith(b"RIFF")


def test_empty_audio_rejected(ok: TestClient) -> None:
    r = ok.post(
        "/api/v1/voice/transcribe",
        data={"session_id": "s"},
        files={"file": ("a.webm", b"", "audio/webm")},
    )
    assert r.status_code == 422


def test_ml_service_down_is_503(down: TestClient) -> None:
    r = down.post("/api/v1/voice/speak", json={"session_id": "s", "text": "hello"})
    assert r.status_code == 503
    assert "ML service" in r.json()["detail"]
