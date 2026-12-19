"""Currency detection (codes, symbols and native-language currency words)."""

from __future__ import annotations

import re

from less_api.validators.text import normalize

CURRENCY_CODES: frozenset[str] = frozenset({"INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD"})

_SYMBOLS: dict[str, str] = {"₹": "INR", "$": "USD", "€": "EUR", "£": "GBP"}

# Latin-script markers (word-bounded, case-sensitive for codes).
_LATIN_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(INR|USD|EUR|GBP|AED|SGD|AUD)\b"), ""),
    (re.compile(r"\bRs\.?(?=\s?\d)|\bRupees?\b|\brupees?\b"), "INR"),
    (re.compile(r"\bUS\$"), "USD"),
    (re.compile(r"\b(?:dollars?|Dollars?)\b"), "USD"),
]

# Native currency words that a correct translation may use instead of a symbol.
NATIVE_CURRENCY_WORDS: dict[str, str] = {
    "രൂപ": "INR",
    "ഡോളർ": "USD",
    "ரூபாய்": "INR",
    "ரூ.": "INR",
    "டாலர்": "USD",
    "रुपये": "INR",
    "रुपए": "INR",
    "रुपया": "INR",
    "रु.": "INR",
    "डॉलर": "USD",
}


def extract_currencies(text: str) -> set[str]:
    text = normalize(text)
    found: set[str] = set()
    for sym, code in _SYMBOLS.items():
        if sym in text:
            found.add(code)
    for pattern, code in _LATIN_PATTERNS:
        for m in pattern.finditer(text):
            found.add(code or m.group(1))
    for word, code in NATIVE_CURRENCY_WORDS.items():
        if word in text:
            found.add(code)
    return found


def compare_currencies(source: str, candidate: str) -> list[str]:
    """Currencies mentioned in the source but missing from the candidate."""
    return sorted(extract_currencies(source) - extract_currencies(candidate))
