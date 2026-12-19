"""Script check: Indic output must not contain stray words in another script.

gemma3 slipped a Spanish word into a Malayalam answer and an earlier attempt slipped in a
Russian word (TECH_STACK §2). Any run of letters in a foreign script is rejected unless it is
a protected term, a currency code or an acronym already present in the English source.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass, field

from less_api.validators.currency import CURRENCY_CODES
from less_api.validators.text import normalize

EXPECTED_SCRIPT: dict[str, str] = {
    "ml": "MALAYALAM",
    "ta": "TAMIL",
    "hi": "DEVANAGARI",
    "en": "LATIN",
}


def char_script(ch: str) -> str | None:
    """Script of a letter/mark (e.g. 'LATIN', 'CYRILLIC', 'MALAYALAM'); None for anything else."""
    cat = unicodedata.category(ch)
    if not (cat.startswith("L") or cat.startswith("M")):
        return None
    name = unicodedata.name(ch, "")
    if not name or name.startswith(("COMBINING", "ZERO WIDTH")):
        return None
    head = name.split(" ", 1)[0]
    if head == "CJK":
        return "HAN"
    return head


def _script_runs(token: str) -> list[tuple[str, str]]:
    """Split a token into contiguous runs of the same script, ignoring non-letters."""
    runs: list[tuple[str, str]] = []
    cur_script: str | None = None
    buf: list[str] = []
    for ch in token:
        s = char_script(ch)
        if s is None:
            if buf and cur_script:
                runs.append((cur_script, "".join(buf)))
            buf, cur_script = [], None
            continue
        if s != cur_script and buf and cur_script:
            runs.append((cur_script, "".join(buf)))
            buf = []
        cur_script = s
        buf.append(ch)
    if buf and cur_script:
        runs.append((cur_script, "".join(buf)))
    return runs


@dataclass(slots=True)
class ScriptCheck:
    ok: bool
    expected: str | None
    offending: list[str] = field(default_factory=list)


def check_script(
    text: str,
    language: str,
    *,
    allowed_terms: set[str] | frozenset[str] | list[str] | None = None,
) -> ScriptCheck:
    expected = EXPECTED_SCRIPT.get(language)
    if expected is None or language == "en":
        return ScriptCheck(ok=True, expected=expected)
    allowed: set[str] = {c.casefold() for c in CURRENCY_CODES}
    for term in allowed_terms or ():
        for word in term.split():
            allowed.add(word.casefold())
            for _, run in _script_runs(word):
                allowed.add(run.casefold())
    offending: list[str] = []
    for token in normalize(text).split():
        for script, run in _script_runs(token):
            if script == expected or run.casefold() in allowed:
                continue
            offending.append(run)
    return ScriptCheck(ok=not offending, expected=expected, offending=offending)
