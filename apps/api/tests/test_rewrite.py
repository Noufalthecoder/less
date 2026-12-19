from __future__ import annotations

import json
from collections.abc import Callable, Iterator
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from less_api.config import Settings
from less_api.db.session import create_engine, create_session_factory
from less_api.main import create_app
from less_api.mvp.rewrite import RewriteRequest, build_messages, clean_output, run_checks
from less_api.mvp.state import MvpState

SOURCE = (
    "Implementation is billed separately at INR 1,20,000 one-time and covers configuration, "
    "two integrations and admin training."
)


def parse_sse(body: str) -> list[tuple[str, dict[str, object]]]:
    events = []
    for block in body.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines())
        events.append((lines["event"], json.loads(lines["data"])))
    return events


def ollama_returning(tokens: list[str]) -> Callable[[httpx.Request], httpx.Response]:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/chat":
            payload = json.loads(request.content)
            assert payload["stream"] is True
            assert payload["messages"][0]["role"] == "system"
            lines = [json.dumps({"message": {"content": t}, "done": False}) for t in tokens]
            lines.append(json.dumps({"message": {"content": ""}, "done": True}))
            return httpx.Response(200, content="\n".join(lines).encode())
        return httpx.Response(404)

    return handler


def make_client(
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


@pytest.fixture
def good_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from make_client(
        tmp_path,
        ollama_returning(
            [
                "Implementation costs ",
                "INR 1,20,000 one-time, ",
                "billed separately. ",
                "It covers setup, two integrations and admin training.",
            ]
        ),
    )


@pytest.fixture
def drifting_client(tmp_path: Path) -> Iterator[TestClient]:
    yield from make_client(
        tmp_path, ollama_returning(["Implementation costs about ", "INR 1.2 lakh."])
    )


@pytest.fixture
def down_client(tmp_path: Path) -> Iterator[TestClient]:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused", request=request)

    yield from make_client(tmp_path, handler)


def test_rewrite_streams_tokens_then_done_with_checks(good_client: TestClient) -> None:
    r = good_client.post(
        "/api/v1/rewrite",
        json={"text": SOURCE, "instruction": "Simplify", "role": "CFO"},
    )
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/event-stream")
    events = parse_sse(r.text)
    names = [e for e, _ in events]
    assert names[-1] == "done"
    assert set(names[:-1]) == {"token"}
    done = events[-1][1]
    assert "1,20,000" in str(done["text"])
    checks = done["checks"]
    assert isinstance(checks, dict)
    assert checks["numbers_preserved"] is True
    assert checks["currency_preserved"] is True
    assert checks["missing"] == []
    assert checks["added"] == []


def test_rewrite_flags_changed_numbers(drifting_client: TestClient) -> None:
    r = drifting_client.post("/api/v1/rewrite", json={"text": SOURCE, "instruction": "Shorten"})
    done = parse_sse(r.text)[-1]
    assert done[0] == "done"
    checks = done[1]["checks"]
    assert isinstance(checks, dict)
    assert checks["numbers_preserved"] is False
    assert "INR 1,20,000" in checks["missing"]
    assert "INR 1.2" in checks["added"]
    assert checks["commitments_preserved"] is False  # "one-time", "billed separately" dropped


def test_rewrite_reports_model_unavailable(down_client: TestClient) -> None:
    r = down_client.post("/api/v1/rewrite", json={"text": SOURCE, "instruction": "Simplify"})
    events = parse_sse(r.text)
    assert events[-1][0] == "error"


def test_rewrite_validates_body(good_client: TestClient) -> None:
    r = good_client.post("/api/v1/rewrite", json={"text": "", "instruction": "x"})
    assert r.status_code == 422


def test_checks_indian_grouping_regrouped_is_flagged() -> None:
    # Same value, but lakh grouping rewritten in western style: currency kept, figure flagged.
    checks = run_checks("Licence: ₹4,50,000 per year.", "Licence costs ₹450,000 per year.")
    assert checks.numbers_preserved is False
    assert checks.currency_preserved is True


def test_checks_dates_and_currency() -> None:
    checks = run_checks(
        "Go-live by 15 March 2026 for USD 12,000.", "Go-live by 15 April 2026 for 12,000."
    )
    assert checks.dates_preserved is False
    assert checks.currency_preserved is False
    assert "USD" in checks.missing


def test_clean_output_strips_preface_and_quotes() -> None:
    assert clean_output('Here is the rewritten passage: "Hello there."') == "Hello there."


def test_prompt_is_short_and_includes_role() -> None:
    msgs = build_messages(RewriteRequest(text=SOURCE, instruction="Simplify", role="CFO"))
    assert "Audience: CFO." in msgs[1]["content"]
    assert len(msgs[0]["content"]) < 600


def test_indian_grouping_change_is_flagged() -> None:
    checks = run_checks(
        "Implementation is billed separately at INR 1,20,000 one-time.",
        "Implementation is billed separately at INR 120,000 one-time.",
    )
    assert not checks.numbers_preserved
    assert any("1,20,000" in m and "120,000" in m for m in checks.missing)


def test_same_grouping_still_passes() -> None:
    checks = run_checks(
        "Implementation is billed separately at INR 1,20,000 one-time.",
        "INR 1,20,000 one-time, billed separately, covers implementation.",
    )
    assert checks.numbers_preserved
