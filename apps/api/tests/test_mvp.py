from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from tests.conftest import db_reachable

needs_db = pytest.mark.skipif(not db_reachable(), reason="Postgres not reachable")


def parse_sse(body: str) -> list[tuple[str, dict[str, object]]]:
    events = []
    for block in body.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def test_healthz(client: TestClient) -> None:
    r = client.get("/healthz")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["ollama"] is True
    assert isinstance(body["db"], bool)


@needs_db
def test_upload_and_list(client: TestClient) -> None:
    files = {"file": ("notes.md", b"# Pricing\nLicence INR 4,50,000 per year.", "text/markdown")}
    r = client.post("/api/v1/documents", files=files)
    assert r.status_code == 201, r.text
    doc = r.json()
    assert doc["status"] == "ready"
    assert doc["filename"] == "notes.md"
    assert doc["page_count"] == 1

    listed = client.get("/api/v1/documents").json()
    assert any(d["id"] == doc["id"] for d in listed)
    assert client.get(f"/api/v1/documents/{doc['id']}").json()["id"] == doc["id"]

    async def cleanup() -> None:
        async with client.app.state.mvp.engine.begin() as conn:  # type: ignore[attr-defined]
            await conn.execute(text("DELETE FROM documents WHERE id = :id"), {"id": doc["id"]})

    assert client.portal is not None
    client.portal.call(cleanup)


def test_upload_rejects_unknown_type(client: TestClient) -> None:
    r = client.post("/api/v1/documents", files={"file": ("x.exe", b"MZ", "application/x")})
    assert r.status_code == 415


def test_chat_sse_event_order(client: TestClient) -> None:
    body = {
        "session_id": "s1",
        "page_id": "pricing",
        "block_id": "b1",
        "selected_text": "Platform licence INR 4,50,000 per year. Implementation billed "
        "separately at INR 1,20,000.",
        "question": "Does the price include implementation?",
        "language": "en",
    }
    r = client.post("/api/v1/chat", json=body)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    events = parse_sse(r.text)
    names = [e for e, _ in events]
    assert names[0] == "meta"
    assert names[-2:] == ["citations", "done"]
    assert set(names[1:-2]) == {"token"}
    text = "".join(str(d["text"]) for e, d in events if e == "token")
    assert "1,20,000" in text
    citations = events[-2][1]["items"]
    assert isinstance(citations, list)
    assert citations[0]["chunk_id"] == "b1"
    assert events[-1][1] == {"grounded": True, "unsupported": False}
