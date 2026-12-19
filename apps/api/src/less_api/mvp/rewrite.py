"""POST /rewrite: prompt-based block rewrite streamed from Ollama as Server-Sent Events.

Events: token* -> done {text, checks} (or error).

After generation the rewrite is validated deterministically (numbers incl. Indian grouping,
currency, dates, commitment terms). The author still approves every change in Studio; these
checks only flag what a reviewer must look at (blueprint §6.5, §8.4).
"""

from __future__ import annotations

import json
import re
from collections.abc import AsyncIterator
from typing import Literal

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from less_api.mvp.state import MvpState, get_state
from less_api.validators import (
    compare_currencies,
    compare_dates,
    compare_protected_terms,
    extract_numbers,
)
from less_api.validators.terms import source_acronyms

router = APIRouter(tags=["rewrite"])

PreserveKind = Literal["numbers", "dates", "commitments", "names"]

SYSTEM_PROMPT = """You rewrite one passage of a B2B sales brochure.
Rules:
- Keep every number, price, currency, percentage, date and name EXACTLY as written.
- Keep commitment wording verbatim (e.g. "one-time", "billed separately", "included", "within").
- Do not add facts, numbers or claims that are not in the passage.
- Follow the instruction for tone, length and clarity only.
- Plain text only: no markdown, no headings, no glossary unless asked.
- Output ONLY the rewritten passage. No preface, no quotes, no notes."""

# Words that signal a commercial or contractual commitment; if the source has them, keep them.
COMMITMENT_TERMS: tuple[str, ...] = (
    "guarantee",
    "guaranteed",
    "uptime",
    "SLA",
    "one-time",
    "per month",
    "per year",
    "annual",
    "included",
    "excluded",
    "billed separately",
    "within",
    "minimum",
    "maximum",
    "at least",
    "no later than",
    "termination",
    "renewal",
    "refund",
    "penalty",
)

_PREFIX_RE = re.compile(
    r"^\s*(?:here(?: is|'s) (?:the |a )?rewritten (?:passage|text|version)[^:\n]*:|"
    r"rewritten (?:passage|text|version):)\s*",
    re.IGNORECASE,
)
_CURRENCY_PREFIX_RE = re.compile(r"(?:₹|\$|€|£|(?:INR|USD|EUR|GBP|Rs\.?)\s?)$")


class RewriteRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    instruction: str = Field(min_length=1, max_length=500)
    role: str | None = Field(default=None, max_length=60)
    preserve: list[PreserveKind] = Field(
        default_factory=lambda: ["numbers", "dates", "commitments"]
    )


class RewriteChecks(BaseModel):
    numbers_preserved: bool
    dates_preserved: bool
    currency_preserved: bool
    commitments_preserved: bool
    missing: list[str]
    added: list[str]

    @property
    def ok(self) -> bool:
        return (
            self.numbers_preserved
            and self.dates_preserved
            and self.currency_preserved
            and self.commitments_preserved
        )


def _sse(event: str, data: object) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def build_messages(req: RewriteRequest) -> list[dict[str, str]]:
    audience = f"\nAudience: {req.role}." if req.role else ""
    user = f"Instruction: {req.instruction.strip()}{audience}\n\nPassage:\n{req.text.strip()}"
    return [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]


def clean_output(text: str) -> str:
    """Strip common model prefaces and wrapping quotes."""
    out = _PREFIX_RE.sub("", text.strip()).strip()
    if len(out) >= 2 and out[0] == out[-1] and out[0] in "\"'“”":
        out = out[1:-1].strip()
    if out.startswith("“") and out.endswith("”"):
        out = out[1:-1].strip()
    return out


def _display_numbers(text: str) -> dict[str, str]:
    """Map each numeric value (as a canonical string) to how it is written, incl. currency."""
    shown: dict[str, str] = {}
    for tok in extract_numbers(text):
        key = format(tok.value, "f")
        if key in shown:
            continue
        prefix = _CURRENCY_PREFIX_RE.search(text[max(0, tok.start - 4) : tok.start])
        shown[key] = f"{prefix.group(0)}{tok.raw}" if prefix else tok.raw
    return shown


def _digits_only(raw: str) -> str:
    return re.sub(r"[^0-9.]", "", raw)


def _grouping(raw: str) -> str:
    """Comma positions of the integer part, e.g. "1,20,000" -> "1,2,3"."""
    integer = re.sub(r"[^0-9,]", "", raw.split(".")[0])
    return ",".join(str(len(g)) for g in integer.split(","))


def run_checks(
    source: str, candidate: str, preserve: list[PreserveKind] | None = None
) -> RewriteChecks:
    """Deterministic preservation checks between the original and the rewrite."""
    preserve = preserve or ["numbers", "dates", "commitments"]
    missing: list[str] = []
    added: list[str] = []

    src_nums = _display_numbers(source)
    cand_nums = _display_numbers(candidate)
    numbers_ok = True
    if "numbers" in preserve:
        gone = [src_nums[k] for k in src_nums if k not in cand_nums]
        new = [cand_nums[k] for k in cand_nums if k not in src_nums]
        # Same value, different digit grouping (e.g. Indian "1,20,000" -> "120,000"): readers in
        # India read lakh grouping, so treat a regrouped figure as changed, not preserved.
        regrouped = [
            f"{src_nums[k]} (written as {cand_nums[k]})"
            for k in src_nums
            if k in cand_nums
            and "," in src_nums[k]
            and _digits_only(src_nums[k]) == _digits_only(cand_nums[k])
            and _grouping(src_nums[k]) != _grouping(cand_nums[k])
        ]
        missing += gone + regrouped
        added += new
        numbers_ok = not gone and not new and not regrouped

    currencies_missing = compare_currencies(source, candidate)
    missing += [c for c in currencies_missing if c not in missing]

    dates_missing = compare_dates(source, candidate) if "dates" in preserve else []
    missing += [d for d in dates_missing if d not in missing]

    commitments_missing: list[str] = []
    if "commitments" in preserve or "names" in preserve:
        terms = [*COMMITMENT_TERMS, *sorted(source_acronyms(source))]
        commitments_missing = compare_protected_terms(source, candidate, terms)
        missing += [t for t in commitments_missing if t not in missing]

    return RewriteChecks(
        numbers_preserved=numbers_ok,
        dates_preserved=not dates_missing,
        currency_preserved=not currencies_missing,
        commitments_preserved=not commitments_missing,
        missing=missing,
        added=added,
    )


async def stream_rewrite(state: MvpState, req: RewriteRequest) -> AsyncIterator[str]:
    # Rough budget: a rewrite should never be much longer than its source.
    num_predict = min(600, max(96, len(req.text) // 2))
    payload = {
        "model": state.settings.model_rewrite,
        "messages": build_messages(req),
        "stream": True,
        "options": {
            "temperature": 0.2,
            "num_ctx": state.settings.llm_num_ctx,
            "num_predict": num_predict,
        },
    }
    pieces: list[str] = []
    try:
        async with state.http.stream(
            "POST", f"{state.settings.ollama_base_url}/api/chat", json=payload
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode(errors="replace")[:200]
                yield _sse("error", {"message": f"Model error {resp.status_code}: {body}"})
                return
            async for line in resp.aiter_lines():
                if not line.strip():
                    continue
                chunk = json.loads(line)
                if chunk.get("error"):
                    yield _sse("error", {"message": str(chunk["error"])})
                    return
                piece = chunk.get("message", {}).get("content", "")
                if piece:
                    pieces.append(piece)
                    yield _sse("token", {"text": piece})
                if chunk.get("done"):
                    break
    except Exception as exc:
        yield _sse("error", {"message": f"Model unavailable: {exc.__class__.__name__}"})
        return

    text = clean_output("".join(pieces))
    if not text:
        yield _sse("error", {"message": "The model returned an empty rewrite."})
        return
    checks = run_checks(req.text, text, req.preserve)
    yield _sse("done", {"text": text, "checks": checks.model_dump()})


@router.post("/rewrite")
async def rewrite(req: RewriteRequest, state: MvpState = Depends(get_state)) -> StreamingResponse:
    return StreamingResponse(
        stream_rewrite(state, req),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
