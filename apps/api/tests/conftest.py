from __future__ import annotations

import json
import socket
from collections.abc import Iterator
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory
from less_api.main import create_app
from less_api.mvp.state import MvpState

TOKENS = ["Implementation ", "is billed separately ", "at INR 1,20,000."]


def ollama_handler(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/api/tags":
        return httpx.Response(200, json={"models": []})
    if request.url.path == "/api/chat":
        lines = [json.dumps({"message": {"content": t}, "done": False}) for t in TOKENS]
        lines.append(json.dumps({"message": {"content": ""}, "done": True}))
        return httpx.Response(200, content="\n".join(lines).encode())
    return httpx.Response(404)


def db_reachable() -> bool:
    try:
        with socket.create_connection(("localhost", 5432), timeout=0.5):
            return True
    except OSError:
        return False


@pytest.fixture
def client(tmp_path: Path) -> Iterator[TestClient]:
    settings = Settings(upload_dir=str(tmp_path / "uploads"))
    engine = create_engine(settings, null_pool=True)
    state = MvpState(
        settings=settings,
        engine=engine,
        sessions=create_session_factory(engine),
        http=httpx.AsyncClient(transport=httpx.MockTransport(ollama_handler)),
    )
    with TestClient(create_app(settings, state)) as c:
        yield c
