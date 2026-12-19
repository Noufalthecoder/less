"""A deterministic fake of the Ollama endpoints the API uses, for httpx.MockTransport.

- /api/tags, /api/chat (MVP native streaming), /api/embed (hashed bag-of-words, 1024-d)
- /v1/chat/completions (OpenAI-compatible; JSON mode and streaming). The reply is chosen from
  the `TASK:` marker in the system prompt and built from the labelled passages it was given,
  including deliberately bad items the API must reject (uncited facts, invented numbers,
  paraphrased excerpts).
"""

from __future__ import annotations

import json
import math
import re
import zlib
from dataclasses import dataclass, field

import httpx

DIM = 1024
MVP_TOKENS = ["Implementation ", "is billed separately ", "at INR 1,20,000."]
_PASSAGE = re.compile(r"\[(C\d+)(?: p\.\d+)?\]\s*\n?(.*?)(?=\n\n\[C\d+|\Z)", re.S)


def embed_text(text: str) -> list[float]:
    vec = [0.0] * DIM
    for tok in re.findall(r"[a-z0-9]+", text.lower()):
        vec[zlib.crc32(tok.encode()) % DIM] += 1.0
    norm = math.sqrt(sum(v * v for v in vec))
    if not norm:
        vec[0], norm = 1.0, 1.0
    return [v / norm for v in vec]


def first_sentence(text: str) -> str:
    m = re.match(r"\s*(.+?[.!?])(\s|$)", text.replace("\n", " "), re.S)
    return (m.group(1) if m else text[:120]).strip()


def passages(user: str) -> dict[str, str]:
    return {m.group(1): m.group(2).strip() for m in _PASSAGE.finditer(user)}


@dataclass
class FakeOllama:
    fail_embed: bool = False
    calls: list[str] = field(default_factory=list)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        self.calls.append(path)
        if path == "/api/tags":
            return httpx.Response(200, json={"models": []})
        if path == "/api/embed":
            if self.fail_embed:
                return httpx.Response(500, json={"error": "model not loaded"})
            inputs = json.loads(request.content)["input"]
            return httpx.Response(200, json={"embeddings": [embed_text(t) for t in inputs]})
        if path == "/api/chat":
            lines = [json.dumps({"message": {"content": t}, "done": False}) for t in MVP_TOKENS]
            lines.append(json.dumps({"message": {"content": ""}, "done": True}))
            return httpx.Response(200, content="\n".join(lines).encode())
        if path == "/v1/chat/completions":
            payload = json.loads(request.content)
            text = self.reply(payload["messages"])
            if payload.get("stream"):
                return httpx.Response(200, content=_sse_stream(text))
            return httpx.Response(
                200,
                json={
                    "choices": [{"message": {"role": "assistant", "content": text}}],
                    "usage": {"prompt_tokens": 100, "completion_tokens": 20},
                },
            )
        return httpx.Response(404, json={"error": "not found"})

    # ------------------------------------------------------------------ task replies
    def reply(self, messages: list[dict[str, str]]) -> str:
        system = messages[0]["content"]
        user = messages[-1]["content"]
        if "TASK: key_facts" in system:
            return json.dumps(self.key_facts(user))
        if "TASK: requirements" in system:
            return json.dumps(self.requirements(user))
        if "TASK: friction" in system:
            return json.dumps(self.friction(user))
        if "TASK: brochure_page" in system:
            return json.dumps(self.page(user))
        if "Assign brochure pages" in system:
            return json.dumps({"pages": []})
        if "answer a reader's question" in system:
            return self.answer(user)
        return "OK"

    def key_facts(self, user: str) -> dict[str, object]:
        ps = passages(user)
        labels = list(ps)
        facts: list[dict[str, object]] = [
            {"text": first_sentence(ps[lb]), "kind": "claim", "sources": [lb]} for lb in labels[:3]
        ]
        facts.append({"text": "Uncited claim about market share.", "kind": "claim", "sources": []})
        facts.append(
            {"text": "The platform costs INR 9,99,999.", "kind": "number", "sources": [labels[0]]}
        )
        facts.append({"text": "Bad label.", "kind": "claim", "sources": ["C99"]})
        return {
            "doc_type": "product brochure",
            "summary": first_sentence(ps[labels[0]]),
            "summary_sources": [labels[0]],
            "key_facts": facts,
        }

    def requirements(self, user: str) -> dict[str, object]:
        needs = re.findall(r"^- (.+)$", user, re.M)
        labels = list(passages(user))
        out: list[dict[str, object]] = []
        for i, need in enumerate(needs):
            if i == 0:
                out.append({"need": need, "status": "addressed", "evidence": labels[:1],
                            "note": "Stated in the overview."})  # fmt: skip
            elif i == 1:
                out.append({"need": need, "status": "partial", "evidence": [], "note": "Vague."})
            else:
                out.append({"need": need, "status": "gap", "evidence": labels[:1], "note": ""})
        return {"requirements": out}

    def friction(self, user: str) -> dict[str, object]:
        ps = passages(user)
        found: list[dict[str, object]] = []
        for label, text in list(ps.items())[:2]:
            words = text.split()
            if len(words) >= 8:
                found.append({
                    "chunk": label, "category": "ambiguous", "severity": "medium",
                    "excerpt": " ".join(words[2:8]),
                    "explanation": "Scope of the commitment is unclear.",
                    "treatment": "highlight_assumption", "roles": ["procurement", "ceo"],
                })  # fmt: skip
            found.append({
                "chunk": label, "category": "dense", "severity": 2,
                "excerpt": "this phrase was paraphrased by the model",
                "explanation": "Hard to read.", "treatment": "simplify", "roles": [],
            })  # fmt: skip
        found.append({"chunk": "C42", "category": "conflict", "severity": 3, "excerpt": "x y z"})
        return {"findings": found}

    def page(self, user: str) -> dict[str, object]:
        ps = passages(user)
        topic = re.search(r"Page topic: (.+)", user)
        first = next(iter(ps))
        return {
            "title": topic.group(1).strip() if topic else "Page",
            "blocks": [
                {"type": "heading", "content": {"text": "Highlights", "level": 2}},
                {"type": "text", "content": {"html": first_sentence(ps[first])},
                 "sources": [first]},
                {"type": "metric", "content": {"label": "Hospitals", "value": "99,999"},
                 "sources": [first]},
                {"type": "list", "content": {"items": ["Uncited bullet"]}, "sources": []},
                {"type": "callout", "content": {"tone": "info", "title": "Note",
                 "body": first_sentence(ps[first])}, "sources": [first, "C77"]},
            ],
        }  # fmt: skip

    def answer(self, user: str) -> str:
        q = re.search(r"Question: (.+)", user)
        question = (q.group(1) if q else "").lower()
        if "warranty" in question:
            return "Not specified in the source. The evidence covers pricing only."
        if "1,20,000" in user:
            return "Implementation is billed separately at INR 1,20,000 one-time [1]."
        return "The platform connects hospital modules [1]."


def _sse_stream(text: str) -> bytes:
    pieces = re.findall(r"\S+\s*", text) or [text]
    lines = [
        "data: " + json.dumps({"choices": [{"delta": {"content": p}}]}) + "\n\n" for p in pieces
    ]
    lines.append(
        "data: "
        + json.dumps({"choices": [], "usage": {"prompt_tokens": 50, "completion_tokens": 9}})
        + "\n\n"
    )
    lines.append("data: [DONE]\n\n")
    return "".join(lines).encode()
