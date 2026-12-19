"""Number extraction that understands Western (450,000) and Indian (4,50,000) digit grouping."""

from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation

from less_api.validators.text import normalize

_NUM_RE = re.compile(r"(?<![\d.,])\d[\d,]*(?:\.\d+)?")
_WESTERN = re.compile(r"^\d{1,3}(?:,\d{3})+$")
_INDIAN = re.compile(r"^\d{1,2}(?:,\d{2})*,\d{3}$")


@dataclass(frozen=True, slots=True)
class NumberToken:
    raw: str
    value: Decimal
    start: int
    end: int


def _to_decimal(s: str) -> Decimal | None:
    try:
        return Decimal(s).normalize()
    except InvalidOperation:
        return None


def extract_numbers(text: str) -> list[NumberToken]:
    """Return every number in `text` with its numeric value.

    "4,50,000" and "450,000" both have value 450000. A comma run that is not a valid
    grouping (e.g. "1,2,3") is treated as separate numbers.
    """
    text = normalize(text)
    tokens: list[NumberToken] = []
    for m in _NUM_RE.finditer(text):
        raw = m.group(0).rstrip(",")
        start = m.start()
        int_part, _, frac = raw.partition(".")
        if "," in int_part and not (_WESTERN.match(int_part) or _INDIAN.match(int_part)):
            offset = start
            for part in int_part.split(","):
                if part:
                    value = _to_decimal(part)
                    if value is not None:
                        tokens.append(NumberToken(part, value, offset, offset + len(part)))
                offset += len(part) + 1
            continue
        value = _to_decimal(int_part.replace(",", "") + (f".{frac}" if frac else ""))
        if value is not None:
            tokens.append(NumberToken(raw, value, start, start + len(raw)))
    return tokens


def number_values(text: str) -> Counter[Decimal]:
    return Counter(t.value for t in extract_numbers(text))


@dataclass(frozen=True, slots=True)
class NumberDiff:
    missing: list[Decimal]
    extra: list[Decimal]

    @property
    def ok(self) -> bool:
        return not self.missing and not self.extra


def compare_numbers(source: str, candidate: str) -> NumberDiff:
    """Every number in `source` must appear in `candidate` and vice versa (as sets of values)."""
    src = set(number_values(source))
    cand = set(number_values(candidate))
    return NumberDiff(missing=sorted(src - cand), extra=sorted(cand - src))


def unsupported_numbers(answer: str, evidence: str) -> list[Decimal]:
    """Numbers stated in an answer that do not occur anywhere in the evidence text.

    Small citation markers like [1] are ignored by the caller before calling this.
    """
    ev = set(number_values(evidence))
    return sorted({v for v in number_values(answer) if v not in ev})
