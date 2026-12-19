"""End-to-end over the real local Postgres (less_test) with Ollama mocked.

upload -> ingest (chunks + embeddings) -> intelligence + Furrow -> generate per stakeholder ->
studio edit + publish -> share -> reader session/events/chat/feedback -> analytics.
"""

from __future__ import annotations

import json
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from less_api.config import Settings
from less_api.main import create_app
from tests.conftest import db_reachable, make_state
from tests.fakes import FakeOllama

pytestmark = pytest.mark.skipif(not db_reachable(), reason="Postgres not reachable")

DOC = """# Acme Hospital OS

Acme Hospital OS connects 8 modules into one platform for mid-size hospitals. Visit acme.com.

## Pricing

Platform licence INR 4,50,000 per year. Implementation is billed separately at INR 1,20,000
one-time and covers configuration, two integrations and admin training.

## Security and compliance

The platform, which was designed over several years together with hospital administrators and
clinicians who wanted a single place to manage registrations, billing, pharmacy stock,
laboratory orders and payroll, is fully compliant with every regulation and has zero downtime.

## Integrations

The EMR connects to the LIS and PACS through HL7 interfaces. Nine modules share one login.
Support is available at acme.in during business hours.
"""


def parse_sse(body: str) -> list[tuple[str, dict[str, Any]]]:
    events = []
    for block in body.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


@pytest.fixture
def fake() -> FakeOllama:
    return FakeOllama()


@pytest.fixture
def api(tmp_path: Path, fake: FakeOllama) -> Iterator[TestClient]:
    settings = Settings(upload_dir=str(tmp_path / "uploads"), job_backend="inline")
    state = make_state(settings, httpx.MockTransport(fake))
    with TestClient(create_app(settings, state)) as c:
        yield c


def sql(client: TestClient, query: str, **params: Any) -> list[Any]:
    async def run() -> list[Any]:
        async with client.app.state.services.engine.connect() as conn:  # type: ignore[attr-defined]
            return list((await conn.execute(text(query), params)).all())

    assert client.portal is not None
    return client.portal.call(run)


def upload(api: TestClient, name: str = "acme.md", body: str = DOC) -> dict[str, Any]:
    r = api.post("/api/v1/documents", files={"file": (name, body.encode(), "text/markdown")})
    assert r.status_code == 201, r.text
    return r.json()


def test_full_product_loop(api: TestClient, fake: FakeOllama) -> None:
    # ---- 1. ingestion
    doc = upload(api)
    assert doc["status"] == "ready", doc
    doc_id = doc["id"]
    chunks = sql(
        api,
        "SELECT c.id, c.text, c.page_number, c.embedding IS NOT NULL FROM source_chunks c "
        "JOIN document_versions v ON v.id = c.document_version_id WHERE v.document_id = :d",
        d=doc_id,
    )
    assert len(chunks) >= 4
    assert all(row[3] for row in chunks), "every chunk is embedded"
    assert all(row[2] == 1 for row in chunks)
    chunk_text = {str(r[0]): r[1] for r in chunks}
    jobs = api.get(f"/api/v1/documents/{doc_id}/jobs").json()
    assert {j["kind"] for j in jobs} == {"ingest", "analyse"}
    assert all(j["status"] == "succeeded" for j in jobs)

    # ---- 2. document intelligence
    intel = api.get(f"/api/v1/documents/{doc_id}/intelligence").json()
    assert intel["status"] == "ready", intel
    assert intel["doc_type"] == "product brochure"
    assert intel["summary"]
    assert intel["summary_chunk_ids"]
    facts = intel["key_facts"]
    assert facts
    assert all(f["source_chunk_ids"] for f in facts)
    texts = " ".join(f["text"] for f in facts)
    assert "9,99,999" not in texts
    assert "Uncited" not in texts
    assert "Bad label" not in texts
    assert {s["title"] for s in intel["sections"]} >= {"Pricing", "Integrations"}
    roles = {s["role"]: s for s in intel["stakeholders"]}
    assert set(roles) == {"executive", "product", "developer"}
    reqs = roles["executive"]["requirements"]
    assert reqs[0]["status"] == "addressed"
    assert reqs[0]["evidence_chunk_ids"]
    assert all(c in chunk_text for c in reqs[0]["evidence_chunk_ids"])
    assert reqs[1]["status"] == "gap"  # "partial" without evidence is downgraded
    assert all(r["evidence_chunk_ids"] == [] for r in reqs if r["status"] == "gap")
    assert roles["executive"]["gap"] == len(reqs) - 1

    # ---- 3. Furrow friction
    report = api.get(f"/api/v1/documents/{doc_id}/friction").json()
    found = report["findings"]
    cats = {f["category"] for f in found}
    assert {"dense", "undefined_term", "missing_evidence", "conflict", "ambiguous"} <= cats
    for f in found:
        assert f["excerpt"] in chunk_text[f["chunk_id"]], f
        assert f["severity"] in (1, 2, 3)
        assert f["affected_roles"]
    assert not any("paraphrased" in f["excerpt"] for f in found)
    assert any(f["detector"] == "llm" for f in found)
    assert report["by_severity"]
    assert report["total"] == len(found)
    sev = [f["severity"] for f in found]
    assert sev == sorted(sev, reverse=True)
    dev_only = api.get(f"/api/v1/documents/{doc_id}/friction?role=developer").json()
    assert all("developer" in f["affected_roles"] for f in dev_only["findings"])

    # ---- 4. brochures per stakeholder
    r = api.post(
        f"/api/v1/documents/{doc_id}/generate",
        json={"roles": ["executive", "developer"], "keywords": ["pricing", "HL7"], "max_pages": 3},
    )
    assert r.status_code == 202, r.text
    gen = r.json()
    assert [b["role"] for b in gen["brochures"]] == ["executive", "developer"]
    assert gen["brochure_id"] == gen["brochures"][0]["brochure_id"]
    exec_id = gen["brochures"][0]["brochure_id"]
    brochure = api.get(f"/api/v1/brochures/{exec_id}").json()
    assert brochure["generation_status"] == "ready"
    assert brochure["status"] == "draft"
    assert brochure["version"] == 1
    pages = brochure["pages"]
    assert 1 <= len(pages) <= 3
    assert pages[0]["title"].startswith("Overview for")
    assert all(p["role_tags"] == ["executive"] for p in pages)
    for p in pages:
        for b in p["blocks"]:
            if b["type"] == "callout" and b["content"]["title"].startswith("Not covered"):
                assert b["source_chunk_ids"] == []  # states an absence
                continue
            if b["type"] != "heading":
                assert b["source_chunk_ids"], b
                assert all(c in chunk_text for c in b["source_chunk_ids"])
    dumped = json.dumps(pages)
    assert "99,999" not in dumped
    assert "Uncited bullet" not in dumped
    assert "C77" not in dumped
    assert any(b["locked"] for p in pages for b in p["blocks"])  # pricing locked

    folder = api.get(f"/api/v1/documents/{doc_id}/brochures").json()
    assert {b["role"] for b in folder["brochures"]} == {"executive", "developer"}
    assert folder["brochures"][0]["keywords"] == ["pricing", "HL7"]
    bad = api.post(f"/api/v1/documents/{doc_id}/generate", json={"roles": ["astronaut"]})
    assert bad.status_code == 400
    assert "astronaut" in bad.json()["detail"]

    # ---- 5. studio: patch with validation, locked blocks, publish
    page = next(
        p for p in pages if any(not b["locked"] and b["type"] == "text" for b in p["blocks"])
    )
    blocks = page["blocks"]
    editable = next(b for b in blocks if not b["locked"] and b["type"] == "text")
    editable["content"]["html"] = "<p>Now serving 4,000 hospitals.</p>"
    r = api.patch(f"/api/v1/brochures/{exec_id}/pages/{page['id']}", json={"blocks": blocks})
    assert r.status_code == 200, r.text
    checks = r.json()["checks"]
    assert any(
        c["block_id"] == editable["id"] and c["issues"][0]["kind"] == "number_not_in_source"
        for c in checks
    )
    locked_page = next(p for p in pages if any(b["locked"] for b in p["blocks"]))
    lblocks = [b for b in locked_page["blocks"] if not b["locked"]]
    r = api.patch(
        f"/api/v1/brochures/{exec_id}/pages/{locked_page['id']}", json={"blocks": lblocks}
    )
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "conflict"

    pub = api.post(f"/api/v1/brochures/{exec_id}/publish").json()
    token = pub["share_token"]
    assert pub["version"] == 1
    assert pub["share_url"].endswith(f"/b/{token}")
    versions = api.get(f"/api/v1/brochures/{exec_id}/versions").json()
    assert {(v["version"], v["status"]) for v in versions} == {(1, "published"), (2, "draft")}
    snap = api.get(f"/api/v1/brochures/{exec_id}?version=1").json()
    assert snap["status"] == "published"
    assert len(snap["pages"]) == len(pages)

    # ---- 6. reader
    share = api.get(f"/api/v1/share/{token}").json()
    assert share["brochure"]["title"].endswith("CEO / Executive")
    spages = share["brochure"]["pages"]
    # Any cited block works: retrieval adds the pricing chunk for a pricing question.
    pricing_page = spages[-1]
    pricing_block = next(b for b in pricing_page["blocks"] if b["source_chunk_ids"])
    sid = api.post(
        "/api/v1/reader/sessions",
        json={"share_token": token, "role": "executive", "priorities": ["Cost"], "language": "en"},
    ).json()["session_id"]
    now = datetime.now(UTC).isoformat()
    ev = [
        {"type": "page_view", "page_id": pricing_page["id"], "ts": now},
        {"type": "page_view", "page_id": pricing_page["id"], "ts": now},
        {"type": "dwell", "page_id": pricing_page["id"], "ts": now, "data": {"ms": 42000}},
        {"type": "scroll_reversal", "page_id": pricing_page["id"], "ts": now},
    ]
    assert (
        api.post("/api/v1/reader/events", json={"session_id": sid, "events": ev}).status_code == 204
    )

    chat = {
        "session_id": sid,
        "page_id": pricing_page["id"],
        "block_id": pricing_block["id"],
        "question": "Is implementation included?",
        "language": "en",
    }
    events = parse_sse(api.post("/api/v1/reader/chat", json=chat).text)
    names = [e for e, _ in events]
    assert names[0] == "meta", names
    assert names[-2:] == ["citations", "done"], names
    answer = "".join(d["text"] for e, d in events if e == "token")
    assert "1,20,000" in answer
    cites = events[-2][1]["items"]
    assert cites
    assert all(c["chunk_id"] in chunk_text for c in cites)
    assert events[-1][1]["grounded"] is True
    assert events[-1][1]["unsupported"] is False
    message_id = events[0][1]["message_id"]

    # Same request through the MVP /chat path: routed to the grounded reader chat.
    events = parse_sse(api.post("/api/v1/chat", json={**chat, "question": "Any warranty?"}).text)
    assert events[-1][1]["unsupported"] is True
    assert "Not specified" in "".join(d["text"] for e, d in events if e == "token")

    r = api.post(
        "/api/v1/reader/feedback",
        json={"session_id": sid, "message_id": message_id, "rating": "helpful"},
    )
    assert r.status_code == 204
    r = api.post(
        "/api/v1/reader/feedback",
        json={"session_id": sid, "message_id": str(uuid.uuid4()), "rating": "helpful"},
    )
    assert r.status_code == 404

    # ---- 7. analytics
    a = api.get(f"/api/v1/analytics/{exec_id}").json()
    assert a["sessions"] == 1
    assert a["views"] == 2
    assert a["questions"] == 2
    assert a["unresolved"] == 1
    assert a["help_rate"] == 1.0
    v1 = a["versions"][0]
    assert v1["version"] == 1
    assert v1["avg_dwell_ms_per_session"] == 42000
    ps = next(p for p in v1["pages"] if p["page_id"] == pricing_page["id"])
    assert ps["views"] == 2
    assert ps["revisits"] == 1
    assert ps["questions"] == 2
    assert ps["unresolved"] == 1
    assert ps["scroll_reversals"] == 1
    assert ps["friction_signal"] == 1 + 2 + 2 + 1
    assert ps["avg_dwell_ms"] == 21000
    assert any(p["source_friction"] > 0 for p in v1["pages"])
    assert a["role_engagement"][0]["role"] == "executive"
    assert a["role_engagement"][0]["top_pages"] == [pricing_page["id"]]

    # Regenerating keeps the same brochure; the draft becomes v2, v1 stays published.
    r = api.post(f"/api/v1/documents/{doc_id}/generate", json={"roles": ["executive"]})
    assert r.json()["brochure_id"] == exec_id
    assert api.get(f"/api/v1/brochures/{exec_id}").json()["version"] == 2
    assert api.get(f"/api/v1/share/{token}").status_code == 200


def test_general_brochure_with_empty_body(api: TestClient) -> None:
    doc = upload(api, "plain.md", DOC)
    r = api.post(f"/api/v1/documents/{doc['id']}/generate")
    assert r.status_code == 202, r.text
    b = api.get(f"/api/v1/brochures/{r.json()['brochure_id']}").json()
    assert b["pages"]
    assert not b["title"].endswith("Executive")


def test_mvp_chat_keeps_arbitrary_session_ids(api: TestClient) -> None:
    body = {
        "session_id": "sim_ses_x",
        "page_id": "pricing",
        "selected_text": "Implementation billed separately at INR 1,20,000.",
        "question": "Is implementation included?",
    }
    events = parse_sse(api.post("/api/v1/chat", json=body).text)
    assert events[0][0] == "meta"
    assert events[-1][0] == "done"
    assert events[-2][1]["items"][0]["chunk_id"] == "pricing:context"
    # A UUID that is not a reader session also stays on the MVP path.
    body |= {"session_id": str(uuid.uuid4()), "page_id": str(uuid.uuid4())}
    assert parse_sse(api.post("/api/v1/chat", json=body).text)[-1][0] == "done"


def test_unknown_share_and_not_ready(api: TestClient) -> None:
    assert api.get("/api/v1/share/does-not-exist-123").status_code == 404
    r = api.post(f"/api/v1/documents/{uuid.uuid4()}/generate")
    assert r.status_code == 404


def test_embedding_failure_marks_document_failed(tmp_path: Path) -> None:
    fake = FakeOllama(fail_embed=True)
    settings = Settings(upload_dir=str(tmp_path / "u"), job_backend="inline", llm_max_retries=0)
    with TestClient(create_app(settings, make_state(settings, httpx.MockTransport(fake)))) as c:
        doc = upload(c, "broken.md")
        assert doc["status"] == "failed"
        assert "Embedding" in doc["error"]
        jobs = c.get(f"/api/v1/documents/{doc['id']}/jobs").json()
        assert jobs[0]["status"] == "failed"
        r = c.post(f"/api/v1/documents/{doc['id']}/generate")
        assert r.status_code == 409


def test_background_jobs_and_memory_backends(tmp_path: Path) -> None:
    settings = Settings(
        upload_dir=str(tmp_path / "u"),
        job_backend="inprocess",
        rate_limit_backend="auto",
        redis_url="redis://localhost:1/0",  # nothing listens here
    )
    with TestClient(create_app(settings, make_state(settings))) as c:
        ready = c.get("/readyz").json()
        assert ready["backends"]["cache"] == "memory"
        assert ready["backends"]["rate_limit"] == "memory"
        doc = upload(c, "bg.md")
        assert doc["status"] in ("uploaded", "processing", "ready")

        async def drain() -> None:
            await c.app.state.services.jobs.drain(30)  # type: ignore[attr-defined]
            await c.app.state.services.jobs.drain(30)  # chained analyse job

        assert c.portal is not None
        c.portal.call(drain)
        assert c.get(f"/api/v1/documents/{doc['id']}").json()["status"] == "ready"
        intel = c.get(f"/api/v1/documents/{doc['id']}/intelligence").json()
        assert intel["status"] == "ready"
