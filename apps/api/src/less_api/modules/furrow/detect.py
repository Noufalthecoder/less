"""Furrow source-level friction detection (blueprint §6.1).

Two passes:
1. A cheap deterministic pre-pass over every chunk: long sentences, undefined acronyms,
   absolute claims ("zero", "∞", "fully compliant"...), and document-wide inconsistencies
   (same counted thing with different numbers, web domains / brand names spelled differently),
   plus complex tables.
2. An LLM pass (qwen2.5, JSON) over the chunks with the most friction, batched a few at a time.

Every finding carries an `excerpt` that is an exact substring of its chunk's text. LLM excerpts
are located in the chunk (exactly, or whitespace-insensitively and then re-sliced from the
chunk); findings whose excerpt cannot be located are dropped.
"""

from __future__ import annotations

import re
import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from less_api.modules.furrow.heuristics import COMMON_ACRONYMS, check_table, defined_acronyms

Category = Literal[
    "dense", "undefined_term", "ambiguous", "missing_evidence", "complex_table", "conflict"
]
Treatment = Literal[
    "simplify",
    "add_definition",
    "comparison_visual",
    "process_diagram",
    "add_faq",
    "highlight_assumption",
    "ask_author",
]
CATEGORIES: tuple[str, ...] = Category.__args__  # type: ignore[attr-defined]
TREATMENTS: tuple[str, ...] = Treatment.__args__  # type: ignore[attr-defined]
ROLE_IDS = ("executive", "product", "developer", "procurement", "operations")

DEFAULT_TREATMENT: dict[str, str] = {
    "dense": "simplify",
    "undefined_term": "add_definition",
    "ambiguous": "highlight_assumption",
    "missing_evidence": "ask_author",
    "complex_table": "comparison_visual",
    "conflict": "ask_author",
}
DEFAULT_ROLES: dict[str, list[str]] = {
    "dense": ["executive", "product"],
    "undefined_term": ["executive", "procurement"],
    "ambiguous": ["procurement", "executive"],
    "missing_evidence": ["executive", "procurement"],
    "complex_table": ["executive", "operations"],
    "conflict": ["executive", "procurement", "developer"],
}

# Acronyms a business reader is expected to know; everything else should be spelled out once.
KNOWN_ACRONYMS = frozenset(
    {"API", "URL", "HTTP", "HTTPS", "AI", "ROI", "KPI", "GST", "OTP", "SMS", "USB", "PIN", "EMI"}
)
LONG_SENTENCE_WORDS = 35
VERY_LONG_SENTENCE_WORDS = 50
MAX_ACRONYM_FINDINGS = 10


@dataclass(slots=True)
class ChunkView:
    id: uuid.UUID
    section_id: uuid.UUID | None
    kind: str
    page_number: int | None
    text: str
    meta: dict[str, Any] = field(default_factory=dict)


@dataclass(slots=True)
class Finding:
    chunk_id: uuid.UUID | None
    section_id: uuid.UUID | None
    category: str
    severity: int
    excerpt: str | None
    explanation: str
    treatment: str
    affected_roles: list[str]
    detector: str = "heuristic"
    details: dict[str, Any] = field(default_factory=dict)


# ----------------------------------------------------------------------------- helpers

_SENTENCE = re.compile(r"[^.!?]+(?:[.!?]+|$)")
_LETTER_SPACED = re.compile(r"(?:\b\S\s){3,}")
_ACRONYM = re.compile(r"\b[A-Z][A-Z0-9]{1,6}s?\b")


def locate_excerpt(text: str, excerpt: str) -> str | None:
    """Return `excerpt` as an exact substring of `text`, or None if it isn't there.

    Tolerates whitespace/line-break differences (PDF text) by matching word-by-word and then
    slicing the original chunk text, so the stored excerpt is always verbatim.
    """
    e = excerpt.strip().strip("\"'“”‘’").strip()
    if len(e) < 3:
        return None
    if e in text:
        return e
    words = e.split()
    if not words:
        return None
    m = re.search(r"\s+".join(re.escape(w) for w in words), text)
    return text[m.start() : m.end()] if m else None


def _sentence_at(text: str, start: int, end: int, limit: int = 160) -> str:
    """The sentence containing [start, end) (no line breaks), trimmed to about `limit` chars
    around the match on word boundaries. Always an exact substring of `text`."""
    ls = max(text.rfind("\n", 0, start) + 1, 0)
    le = text.find("\n", end)
    le = len(text) if le == -1 else le
    for s, e in sentence_spans(text):
        if s <= start < e:
            ls, le = max(ls, s), min(le, e)
            break
    if le - ls > limit:
        lo = max(ls, start - limit // 2)
        hi = min(le, end + limit // 2)
        if lo > ls:
            sp = text.find(" ", lo, start)
            lo = sp + 1 if sp != -1 else lo
        if hi < le:
            sp = text.rfind(" ", end, hi)
            hi = sp if sp != -1 else hi
        ls, le = lo, hi
    return text[ls:le].strip()


def sentence_spans(text: str) -> list[tuple[int, int]]:
    out: list[tuple[int, int]] = []
    for m in _SENTENCE.finditer(text):
        seg = m.group(0)
        lead = len(seg) - len(seg.lstrip())
        s, e = m.start() + lead, m.end()
        while e > s and text[e - 1].isspace():
            e -= 1
        if e > s:
            out.append((s, e))
    return out


# ----------------------------------------------------------------------------- pre-pass

ABSOLUTE_RE = re.compile(
    r"∞|\b(?:(?:zero|0)\s?manual|zero|unlimited|infinite(?:ly)?|guarantee[sd]?|fully[ -]compliant|"
    r"100\s?%|no downtime|never fails?|always[- ]on|instant(?:ly)?|seamless(?:ly)?|"
    r"error[- ]free|best[- ]in[- ]class|world[- ]class)\b",
    re.IGNORECASE,
)
STRONG_ABSOLUTE = re.compile(
    r"∞|unlimited|infinite|guarantee|fully[ -]compliant|100\s?%|no downtime|error[- ]free",
    re.IGNORECASE,
)

NUMBER_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15, "twenty": 20,
}  # fmt: skip
COUNTED_NOUNS = (
    "modules|integrations|apps|applications|products|hospitals|languages|features|reports|"
    "locations|branches|departments|languages|currencies|days|weeks|months|steps|users|beds"
)
COUNT_RE = re.compile(
    rf"\b(\d{{1,4}}|{'|'.join(NUMBER_WORDS)})\s+(?:[A-Za-z-]+\s+)?({COUNTED_NOUNS})\b",
    re.IGNORECASE,
)
DOMAIN_RE = re.compile(r"\b(?:[a-z0-9-]+\.)+(?:com|in|io|org|net|co|ai|app)\b", re.IGNORECASE)
CAMEL_RE = re.compile(r"\b[A-Z][a-z]+[A-Z][a-z]+\b")
SPLIT_NAME_RE = re.compile(r"\b([A-Z][a-z]+) ([A-Z][a-z]+)\b")


def _is_list_like(span: str) -> bool:
    lines = [ln for ln in span.splitlines() if ln.strip()]
    return len(lines) >= 3 and sum(len(ln.split()) for ln in lines) / len(lines) < 8


def _count_value(raw: str) -> int:
    return int(raw) if raw.isdigit() else NUMBER_WORDS[raw.lower()]


def prepass(chunks: list[ChunkView]) -> list[Finding]:
    findings: list[Finding] = []
    full_text = "\n\n".join(c.text for c in chunks)
    defined = defined_acronyms(full_text)
    acronyms_seen: set[str] = set()
    acronym_counts: dict[str, int] = defaultdict(int)
    for a in _ACRONYM.findall(full_text):
        acronym_counts[a.rstrip("s") if a[:-1].isupper() and a.endswith("s") else a] += 1

    for c in chunks:
        if c.kind == "table":
            table = c.meta.get("table") if isinstance(c.meta, dict) else None
            if isinstance(table, dict):
                for hf in check_table(table.get("columns", []), table.get("rows", [])):
                    findings.append(
                        Finding(
                            c.id, c.section_id, "complex_table",
                            3 if hf.severity == "high" else 2,
                            locate_excerpt(c.text, c.text.splitlines()[0]) if c.text else None,
                            hf.explanation, "comparison_visual",
                            DEFAULT_ROLES["complex_table"], details=hf.details,
                        )
                    )  # fmt: skip
            continue
        text = c.text

        # Long sentences: report the longest one per chunk.
        longest: tuple[int, int, int] | None = None
        for s, e in sentence_spans(text):
            n = len(text[s:e].split())
            if _is_list_like(text[s:e]):
                continue  # unpunctuated bullet lines (common in PDFs), not one long sentence
            if n > LONG_SENTENCE_WORDS and (longest is None or n > longest[2]):
                longest = (s, e, n)
        if longest:
            s, e, n = longest
            findings.append(
                Finding(
                    c.id, c.section_id, "dense", 3 if n > VERY_LONG_SENTENCE_WORDS else 2,
                    text[s:e], f"One sentence runs {n} words; readers lose the thread.",
                    "simplify", DEFAULT_ROLES["dense"], details={"words": n},
                )
            )  # fmt: skip

        # Undefined acronyms (first use in the document).
        decorative = {m.span() for m in _LETTER_SPACED.finditer(text)}
        for m in _ACRONYM.finditer(text):
            raw = m.group(0)
            a = raw[:-1] if raw.endswith("s") and raw[:-1].isupper() else raw
            if (
                a in defined
                or a in COMMON_ACRONYMS
                or a in KNOWN_ACRONYMS
                or a in acronyms_seen
                or len(set(a)) == 1
                or any(s <= m.start() < e for s, e in decorative)
                or len(acronyms_seen) >= MAX_ACRONYM_FINDINGS
            ):
                continue
            acronyms_seen.add(a)
            uses = acronym_counts.get(a, 1)
            findings.append(
                Finding(
                    c.id, c.section_id, "undefined_term", 2 if uses >= 3 else 1,
                    _sentence_at(text, m.start(), m.end()),
                    f'"{a}" is used {uses}x but never spelled out.',
                    "add_definition", DEFAULT_ROLES["undefined_term"],
                    details={"term": a, "uses": uses},
                )
            )  # fmt: skip

        # Absolute or unbounded claims without stated evidence.
        for m in ABSOLUTE_RE.finditer(text):
            strong = bool(STRONG_ABSOLUTE.search(m.group(0)))
            findings.append(
                Finding(
                    c.id, c.section_id, "missing_evidence", 2 if strong else 1,
                    _sentence_at(text, m.start(), m.end()),
                    f'Absolute claim "{m.group(0).strip()}" with no stated basis, scope or '
                    "measurement.",
                    "highlight_assumption", DEFAULT_ROLES["missing_evidence"],
                    details={"claim": m.group(0).strip()},
                )
            )  # fmt: skip

    findings += _inconsistencies(chunks)
    return _dedupe(findings)


def _inconsistencies(chunks: list[ChunkView]) -> list[Finding]:
    out: list[Finding] = []
    # Same counted noun, different numbers ("8 modules" vs "nine modules").
    counts: dict[str, list[tuple[int, ChunkView, int, int]]] = defaultdict(list)
    for c in chunks:
        for m in COUNT_RE.finditer(c.text):
            noun = m.group(2).lower().rstrip("s")
            counts[noun].append((_count_value(m.group(1)), c, m.start(), m.end()))
    for noun, hits in counts.items():
        values = sorted({v for v, *_ in hits})
        if len(values) < 2 or noun in {"day", "week", "month", "user", "bed", "step"}:
            continue
        freq: dict[int, int] = defaultdict(int)
        for v, *_ in hits:
            freq[v] += 1
        minority = min(values, key=lambda v: (freq[v], v))
        v, c, s, e = next(h for h in hits if h[0] == minority)
        out.append(
            Finding(
                c.id, c.section_id, "conflict", 3, c.text[s:e],
                f"The number of {noun}s is stated differently across the document: "
                + ", ".join(str(x) for x in values) + ".",
                "ask_author", DEFAULT_ROLES["conflict"],
                details={"noun": noun, "values": values},
            )
        )  # fmt: skip

    # Web domains for the same name with different spellings / TLDs.
    by_stem: dict[str, dict[str, tuple[ChunkView, int, int]]] = defaultdict(dict)
    for c in chunks:
        for m in DOMAIN_RE.finditer(c.text):
            dom = m.group(0).lower()
            labels = dom.split(".")
            base = ".".join(labels[-2:])
            stem = re.sub(r"[^a-z0-9]", "", labels[-2])
            by_stem[stem].setdefault(base, (c, m.start(), m.end()))
    for stem, bases in by_stem.items():
        if len(bases) > 1:
            variants = sorted(bases)
            c, s, e = bases[variants[-1]]
            out.append(
                Finding(
                    c.id, c.section_id, "conflict", 2, c.text[s:e],
                    f"Different web domains are given for {stem}: {', '.join(variants)}.",
                    "ask_author", ["developer", "procurement"],
                    details={"domains": variants},
                )
            )  # fmt: skip

    # Brand written both as one word and two ("ZenoHosp" vs "Zeno Hosp").
    camel = {w.lower(): w for c in chunks for w in CAMEL_RE.findall(c.text)}
    reported: set[str] = set()
    for c in chunks:
        for m in SPLIT_NAME_RE.finditer(c.text):
            joined = (m.group(1) + m.group(2)).lower()
            if joined in camel and joined not in reported:
                reported.add(joined)
                out.append(
                    Finding(
                        c.id, c.section_id, "conflict", 1, m.group(0),
                        f'The name is written both as "{camel[joined]}" and "{m.group(0)}".',
                        "simplify", ["executive", "procurement"],
                        details={"variants": [camel[joined], m.group(0)]},
                    )
                )  # fmt: skip
    return out


def _dedupe(findings: list[Finding]) -> list[Finding]:
    seen: set[tuple[Any, str, str, str]] = set()
    out: list[Finding] = []
    for f in findings:
        what = str(f.details.get("term") or f.details.get("claim") or "").lower()
        key = (f.chunk_id, f.category, (f.excerpt or "")[:80].lower(), what)
        if key in seen:
            continue
        seen.add(key)
        out.append(f)
    return out


def overlaps(a: Finding, b: Finding) -> bool:
    if a.chunk_id != b.chunk_id or a.category != b.category:
        return False
    ea, eb = (a.excerpt or "").lower(), (b.excerpt or "").lower()
    return bool(ea and eb and (ea in eb or eb in ea))


# ----------------------------------------------------------------------------- LLM pass

FRICTION_SYSTEM = """TASK: friction. You review passages of a business document for reading
friction. For each passage, report at most 3 real problems a busy reader would hit.
Return JSON: {"findings": [{"chunk": "C1", "category": ..., "severity": 1|2|3,
"excerpt": "...", "explanation": "...", "treatment": ..., "roles": [...]}]}
- chunk: the passage LABEL only, exactly as shown in brackets (e.g. "C2"), never its text.
- category: dense (hard to parse), undefined_term (jargon/acronym not explained), ambiguous
  (unclear scope or commitment), missing_evidence (claim with no proof or basis),
  complex_table, conflict (contradicts another statement).
- excerpt: copy a short phrase (3-25 words) VERBATIM from that passage. Never paraphrase.
- explanation: one sentence on why it slows a reader down.
- treatment: simplify | add_definition | comparison_visual | process_diagram | add_faq |
  highlight_assumption | ask_author
- roles: who is affected, from executive, product, developer, procurement, operations.
- Report nothing for clear passages. Return {"findings": []} if all are clear."""


class LLMFinding(BaseModel):
    chunk: str
    category: Category
    severity: int = Field(default=2, ge=1, le=3)
    excerpt: str = ""
    explanation: str = ""
    treatment: str = ""
    roles: list[str] = Field(default_factory=list)

    @field_validator("severity", mode="before")
    @classmethod
    def _sev(cls, v: object) -> object:
        mapping = {"low": 1, "medium": 2, "high": 3}
        return mapping.get(str(v).lower(), v) if isinstance(v, str) else v


class LLMFindings(BaseModel):
    findings: list[LLMFinding] = Field(default_factory=list)


def select_llm_chunks(chunks: list[ChunkView], pre: list[Finding], limit: int) -> list[ChunkView]:
    hits: dict[uuid.UUID, int] = defaultdict(int)
    for f in pre:
        if f.chunk_id:
            hits[f.chunk_id] += f.severity
    ranked = sorted(
        (c for c in chunks if c.kind == "text" and len(c.text.split()) >= 12),
        key=lambda c: (-hits.get(c.id, 0), -len(c.text)),
    )
    return sorted(ranked[:limit], key=lambda c: c.page_number or 0)


def batch_messages(batch: list[ChunkView]) -> tuple[list[dict[str, str]], dict[str, ChunkView]]:
    labels = {f"C{i}": c for i, c in enumerate(batch, start=1)}
    body = "\n\n".join(
        f"[{label}{f' p.{c.page_number}' if c.page_number else ''}]\n{c.text[:1400]}"
        for label, c in labels.items()
    )
    return (
        [
            {"role": "system", "content": FRICTION_SYSTEM},
            {"role": "user", "content": f"Passages:\n\n{body}"},
        ],
        labels,
    )


def accept_llm_findings(result: LLMFindings, labels: dict[str, ChunkView]) -> list[Finding]:
    out: list[Finding] = []
    for f in result.findings:
        label = f.chunk.strip().strip("[]").split()[0] if f.chunk.strip() else ""
        named = labels.get(label)
        # Small models sometimes put passage text instead of the label: then the excerpt
        # decides, and only if it is verbatim in exactly one passage of this batch.
        candidates = [named] if named is not None else list(labels.values())
        hits = [(c, e) for c in candidates if (e := locate_excerpt(c.text, f.excerpt))]
        if len(hits) != 1:
            continue  # not verbatim (or ambiguous): drop rather than show an invented quote
        chunk, excerpt = hits[0]
        roles = [r for r in dict.fromkeys(f.roles) if r in ROLE_IDS] or DEFAULT_ROLES[f.category]
        treatment = f.treatment if f.treatment in TREATMENTS else DEFAULT_TREATMENT[f.category]
        out.append(
            Finding(
                chunk.id, chunk.section_id, f.category, f.severity, excerpt,
                (f.explanation or f.category.replace("_", " ")).strip()[:500],
                treatment, roles, detector="llm",
            )
        )  # fmt: skip
    return out
