"""Opt-in live smoke test against a running API + real Ollama (nothing is mocked).

    uv run python scripts/smoke_live.py [path/to/document.(pdf|docx|md|txt)] \
        [--api http://localhost:8000/api/v1] [--role executive] [--pages 2]

upload -> ready -> intelligence + Furrow -> generate (one stakeholder) -> publish -> share ->
reader session -> grounded chat (one answerable, one not) -> events/feedback -> analytics.
Without a path it uploads a small built-in proposal. Takes a few minutes on an M1 (qwen2.5 7B).
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx

SAMPLE = """# Northwind Clinic Suite: proposal

Northwind Clinic Suite connects 6 modules (registration, billing, pharmacy, lab, HR and
finance) for clinics with 20 to 200 beds.

## Pricing

Platform licence INR 4,50,000 per year for up to 50 users. Implementation is billed
separately at INR 1,20,000 one-time and covers configuration, two integrations and admin
training. Additional users cost INR 2,000 per user per month.

## Security

Data is encrypted at rest with AES-256 and in transit with TLS 1.3. Backups run nightly and
are kept for 30 days. The platform is fully compliant and offers zero downtime.

## Integrations and APIs

A REST API with OAuth 2.0 is available. HL7 v2 interfaces connect the LIS and PACS. The EMR
exports FHIR R4 resources.

## Rollout

Go-live takes 8 weeks: discovery (2 weeks), configuration (4 weeks) and training (2 weeks).
"""


def step(msg: str) -> None:
    print(f"\n== {msg}", flush=True)


def wait(fn: Any, what: str, timeout_s: float, every: float = 3.0) -> Any:
    start = time.monotonic()
    while True:
        value, done = fn()
        if done:
            print(f"   {what}: done in {time.monotonic() - start:.0f}s")
            return value
        if time.monotonic() - start > timeout_s:
            sys.exit(f"timed out waiting for {what}: {value}")
        time.sleep(every)


def sse(resp: httpx.Response) -> list[tuple[str, dict[str, Any]]]:
    out = []
    for block in resp.text.strip().split("\n\n"):
        lines = dict(line.split(": ", 1) for line in block.splitlines() if ": " in line)
        if "event" in lines:
            out.append((lines["event"], json.loads(lines["data"])))
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("path", nargs="?")
    ap.add_argument("--api", default="http://localhost:8000/api/v1")
    ap.add_argument("--role", default="executive")
    ap.add_argument("--pages", type=int, default=2)
    ap.add_argument("--question", default="How much does implementation cost?")
    args = ap.parse_args()
    c = httpx.Client(base_url=args.api, timeout=600)

    step("upload")
    if args.path:
        p = Path(args.path)
        files = {"file": (p.name, p.read_bytes())}
    else:
        files = {"file": ("northwind-proposal.md", SAMPLE.encode(), "text/markdown")}
    r = c.post("/documents", files=files)
    r.raise_for_status()
    doc = r.json()
    print(f"   {doc['id']} {doc['filename']} status={doc['status']} pages={doc['page_count']}")

    step("ingestion (extract, chunk, embed with bge-m3)")

    def doc_ready() -> tuple[Any, bool]:
        d = c.get(f"/documents/{doc['id']}").json()
        if d["status"] == "failed":
            sys.exit(f"ingestion failed: {d.get('error')}")
        return d, d["status"] == "ready"

    wait(doc_ready, "document ready", 600)

    step("intelligence + Furrow (qwen2.5)")

    def intel_ready() -> tuple[Any, bool]:
        i = c.get(f"/documents/{doc['id']}/intelligence").json()
        return i, i["status"] in ("ready", "failed")

    intel = wait(intel_ready, "analysis", 1800, every=5)
    print(f"   status={intel['status']} type={intel['doc_type']!r} error={intel['error']}")
    print(f"   summary: {intel['summary']}")
    print(f"   sections: {len(intel['sections'])}, key facts: {len(intel['key_facts'])}")
    for f in intel["key_facts"][:5]:
        print(f"     - [{f['kind']}] {f['text']}  ({len(f['source_chunk_ids'])} source)")
    for s in intel["stakeholders"]:
        print(
            f"   {s['name']}: score {s['score']} "
            f"(addressed {s['addressed']}, partial {s['partial']}, gap {s['gap']})"
        )
    fr = c.get(f"/documents/{doc['id']}/friction").json()
    print(f"   friction: {fr['total']} findings by category {fr['by_category']}")
    for f in fr["findings"][:6]:
        print(
            f"     - p.{f['page_number']} sev {f['severity']} {f['category']} "
            f"[{f['detector']}]: “{f['excerpt'][:90]}” → {f['treatment']}"
        )

    step(f"generate brochure for {args.role}")
    r = c.post(
        f"/documents/{doc['id']}/generate",
        json={"roles": [args.role], "max_pages": args.pages, "keywords": ["cost", "rollout"]},
    )
    r.raise_for_status()
    bid = r.json()["brochure_id"]

    def gen_ready() -> tuple[Any, bool]:
        b = c.get(f"/brochures/{bid}").json()
        if b["generation_status"] == "failed":
            sys.exit("generation failed")
        return b, b["generation_status"] == "ready"

    brochure = wait(gen_ready, "brochure", 1800, every=5)
    print(f"   {brochure['title']!r}: {len(brochure['pages'])} pages")
    for page in brochure["pages"]:
        kinds = [b["type"] for b in page["blocks"]]
        cited = sum(1 for b in page["blocks"] if b["source_chunk_ids"])
        print(f"     - {page['title']!r}: {kinds} ({cited} cited)")

    step("publish + share")
    pub = c.post(f"/brochures/{bid}/publish").json()
    print(f"   version {pub['version']} → {pub['share_url']}")
    share = c.get(f"/share/{pub['share_token']}").json()
    pages = share["brochure"]["pages"]
    sid = c.post(
        "/reader/sessions",
        json={"share_token": pub["share_token"], "role": args.role, "language": "en"},
    ).json()["session_id"]
    page = pages[-1]
    now = datetime.now(UTC).isoformat()
    c.post(
        "/reader/events",
        json={
            "session_id": sid,
            "events": [
                {"type": "page_view", "page_id": page["id"], "ts": now},
                {"type": "dwell", "page_id": page["id"], "ts": now, "data": {"ms": 18000}},
            ],
        },
    ).raise_for_status()

    step("grounded reader chat")
    message_id = None
    for q in (args.question, "What is the warranty period for hardware?"):
        t0 = time.monotonic()
        events = sse(
            c.post(
                "/chat",
                json={"session_id": sid, "page_id": page["id"], "question": q, "language": "en"},
            )
        )
        answer = "".join(d["text"] for e, d in events if e == "token")
        cites = next((d["items"] for e, d in events if e == "citations"), [])
        done = next((d for e, d in events if e in ("done", "error")), {})
        message_id = message_id or next(d["message_id"] for e, d in events if e == "meta")
        print(f"   Q: {q}  ({time.monotonic() - t0:.1f}s)")
        print(f"   A: {answer}")
        print(f"      citations: {[(x['chunk_id'][:8], x['page_number']) for x in cites]}")
        print(f"      done: {done}")
    c.post(
        "/reader/feedback",
        json={"session_id": sid, "message_id": message_id, "rating": "helpful"},
    ).raise_for_status()

    step("analytics")
    a = c.get(f"/analytics/{bid}").json()
    keys = ("sessions", "views", "questions", "unresolved", "help_rate")
    print("   " + ", ".join(f"{k}={a[k]}" for k in keys))
    for p in a["versions"][0]["pages"]:
        print(
            f"     - {p['title']!r}: views {p['views']}, questions {p['questions']}, "
            f"signal {p['friction_signal']}, source friction {p['source_friction']}"
        )
    print("\nOK")


if __name__ == "__main__":
    main()
