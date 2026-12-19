"""Deterministic source-level friction checks (blueprint §6.1). No LLM involved."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

LONG_SENTENCE_WORDS = 35
VERY_LONG_SENTENCE_WORDS = 50
DENSE_PARAGRAPH_WORDS = 150
COMPLEX_TABLE_COLUMNS = 6
COMPLEX_TABLE_ROWS = 12

COMMON_ACRONYMS = frozenset(
    {
        "INR",
        "USD",
        "EUR",
        "GBP",
        "PDF",
        "FAQ",
        "CEO",
        "CTO",
        "CFO",
        "USA",
        "UK",
        "AM",
        "PM",
        "ID",
        "OK",
        "TV",
        "IT",
        "HR",
        "Q1",
        "Q2",
        "Q3",
        "Q4",
        "FY",
    }
)

_SENT_SPLIT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])")
_ACRONYM = re.compile(r"\b[A-Z][A-Z0-9]{1,6}s?\b")
_NUMERIC = re.compile(r"^[\s₹$€£%.,:\-+0-9a-zA-Z]*\d[\s₹$€£%.,:\-+0-9]*$")


@dataclass(slots=True)
class HeuristicFinding:
    category: str
    severity: str
    explanation: str
    treatment: str
    section_key: Any = None
    chunk_key: Any = None
    details: dict[str, Any] = field(default_factory=dict)


def words(text: str) -> list[str]:
    return text.split()


def sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENT_SPLIT.split(text.replace("\n", " ")) if s.strip()]


def defined_acronyms(text: str) -> set[str]:
    """Acronyms defined anywhere in the document.

    Recognises 'Service Level Agreement (SLA)', 'SLA (Service ...)' and 'SLA means ...'.
    """
    defined: set[str] = set()
    for m in re.finditer(r"\(([A-Z][A-Z0-9]{1,6})s?\)", text):
        defined.add(m.group(1))
    for m in re.finditer(r"\b([A-Z][A-Z0-9]{1,6})\s*\(([A-Za-z][^)]{3,})\)", text):
        defined.add(m.group(1))
    for m in re.finditer(r"\b([A-Z][A-Z0-9]{1,6})\s+(?:means|stands for|refers to)\b", text):
        defined.add(m.group(1))
    return defined


def check_text(text: str, *, defined: set[str]) -> list[HeuristicFinding]:
    out: list[HeuristicFinding] = []
    for para in [p for p in re.split(r"\n\s*\n", text) if p.strip()]:
        n = len(words(para))
        if n > DENSE_PARAGRAPH_WORDS:
            out.append(
                HeuristicFinding(
                    "dense_paragraph",
                    "high" if n > 2 * DENSE_PARAGRAPH_WORDS else "medium",
                    f"Paragraph has {n} words without a break.",
                    "simplify",
                    details={"words": n, "excerpt": para[:160]},
                )
            )
    for sent in sentences(text):
        n = len(words(sent))
        if n > LONG_SENTENCE_WORDS:
            out.append(
                HeuristicFinding(
                    "long_sentence",
                    "high" if n > VERY_LONG_SENTENCE_WORDS else "medium",
                    f"Sentence has {n} words.",
                    "simplify",
                    details={"words": n, "excerpt": sent[:200]},
                )
            )
    undefined = sorted(
        {
            a.rstrip("s") if a.endswith("s") and a[:-1].isupper() else a
            for a in _ACRONYM.findall(text)
        }
        - defined
        - COMMON_ACRONYMS
    )
    undefined = [a for a in undefined if not a.isdigit() and any(c.isalpha() for c in a)]
    if undefined:
        out.append(
            HeuristicFinding(
                "undefined_acronym",
                "medium" if len(undefined) > 2 else "low",
                "Acronyms used without a definition: " + ", ".join(undefined[:10]),
                "add_definition",
                details={"acronyms": undefined[:25]},
            )
        )
    return out


def check_table(columns: list[str], rows: list[list[str]]) -> list[HeuristicFinding]:
    cells = [c for r in rows for c in r]
    numeric = sum(1 for c in cells if _NUMERIC.match(c or ""))
    ratio = numeric / len(cells) if cells else 0.0
    reasons: list[str] = []
    if len(columns) > COMPLEX_TABLE_COLUMNS:
        reasons.append(f"{len(columns)} columns")
    if len(rows) > COMPLEX_TABLE_ROWS:
        reasons.append(f"{len(rows)} rows")
    if len(cells) >= 30 and ratio > 0.6:
        reasons.append(f"{round(ratio * 100)}% numeric cells")
    if not reasons:
        return []
    return [
        HeuristicFinding(
            "complex_table",
            "high" if len(reasons) > 1 else "medium",
            "Complex table: " + ", ".join(reasons) + ".",
            "comparison_visual",
            details={"columns": len(columns), "rows": len(rows), "numeric_ratio": round(ratio, 2)},
        )
    ]
