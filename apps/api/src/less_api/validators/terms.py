"""Protected terms (product names, legal entities, currency codes) must survive verbatim."""

from __future__ import annotations

import re

from less_api.validators.text import normalize

_ACRONYM = re.compile(r"\b[A-Z][A-Z0-9]{1,7}\b")


def source_acronyms(text: str) -> set[str]:
    """Upper-case acronyms (SLA, API, GST) present in the English source."""
    return set(_ACRONYM.findall(text))


def compare_protected_terms(
    source: str, candidate: str, terms: list[str] | tuple[str, ...]
) -> list[str]:
    """Protected terms that appear in the source but not verbatim in the candidate."""
    src = normalize(source).casefold()
    cand = normalize(candidate).casefold()
    return [t for t in terms if t and t.casefold() in src and t.casefold() not in cand]
