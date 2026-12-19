"""Date extraction and month-preservation checks across en/ml/ta/hi."""

from __future__ import annotations

import re
from dataclasses import dataclass

from less_api.validators.numbers import number_values
from less_api.validators.text import normalize

_EN_MONTHS = [
    ("january", "jan"),
    ("february", "feb"),
    ("march", "mar"),
    ("april", "apr"),
    ("may", "may"),
    ("june", "jun"),
    ("july", "jul"),
    ("august", "aug"),
    ("september", "sep"),
    ("october", "oct"),
    ("november", "nov"),
    ("december", "dec"),
]

# Month names a correct translation may use (Malayalam, Tamil, Hindi).
NATIVE_MONTHS: dict[int, tuple[str, ...]] = {
    1: ("ജനുവരി", "ஜனவரி", "जनवरी"),
    2: ("ഫെബ്രുവരി", "பிப்ரவரி", "फ़रवरी", "फरवरी"),
    3: ("മാർച്ച്", "മാര്‍ച്ച്", "மார்ச்", "मार्च"),
    4: ("ഏപ്രിൽ", "ஏப்ரல்", "अप्रैल"),
    5: ("മേയ്", "മെയ്", "மே", "मई"),
    6: ("ജൂൺ", "ஜூன்", "जून"),
    7: ("ജൂലൈ", "ஜூலை", "जुलाई"),
    8: ("ഓഗസ്റ്റ്", "ആഗസ്റ്റ്", "ஆகஸ்ட்", "अगस्त"),
    9: ("സെപ്റ്റംബർ", "செப்டம்பர்", "सितंबर", "सितम्बर"),
    10: ("ഒക്ടോബർ", "அக்டோபர்", "अक्टूबर"),
    11: ("നവംബർ", "நவம்பர்", "नवंबर", "नवम्बर"),
    12: ("ഡിസംബർ", "டிசம்பர்", "दिसंबर", "दिसम्बर"),
}

_MONTH_ALT = "|".join(f"{full}|{abbr}" for full, abbr in _EN_MONTHS)
_ISO = re.compile(r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b")
_DMY = re.compile(r"\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b")
_D_MON_Y = re.compile(
    rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({_MONTH_ALT})\.?,?\s+(\d{{4}})\b", re.IGNORECASE
)
_MON_D_Y = re.compile(
    rf"\b({_MONTH_ALT})\.?\s+(\d{{1,2}})(?:st|nd|rd|th)?,?\s+(\d{{4}})\b", re.IGNORECASE
)
_MON_Y = re.compile(rf"\b({_MONTH_ALT})\.?,?\s+(\d{{4}})\b", re.IGNORECASE)


def _month_index(name: str) -> int:
    name = name.lower().rstrip(".")
    for i, (full, abbr) in enumerate(_EN_MONTHS, start=1):
        if name in (full, abbr):
            return i
    raise ValueError(name)


@dataclass(frozen=True, slots=True)
class DateToken:
    raw: str
    year: int
    month: int
    day: int | None


def extract_dates(text: str) -> list[DateToken]:
    """Extract dates written in English/numeric form (dd/mm/yyyy is assumed day-first)."""
    text = normalize(text)
    out: list[DateToken] = []
    spans: list[tuple[int, int]] = []

    def add(m: re.Match[str], y: int, mo: int, d: int | None) -> None:
        if any(s <= m.start() < e for s, e in spans) or not 1 <= mo <= 12:
            return
        if d is not None and not 1 <= d <= 31:
            return
        spans.append(m.span())
        out.append(DateToken(m.group(0), y, mo, d))

    for m in _ISO.finditer(text):
        add(m, int(m.group(1)), int(m.group(2)), int(m.group(3)))
    for m in _DMY.finditer(text):
        add(m, int(m.group(3)), int(m.group(2)), int(m.group(1)))
    for m in _D_MON_Y.finditer(text):
        add(m, int(m.group(3)), _month_index(m.group(2)), int(m.group(1)))
    for m in _MON_D_Y.finditer(text):
        add(m, int(m.group(3)), _month_index(m.group(1)), int(m.group(2)))
    for m in _MON_Y.finditer(text):
        add(m, int(m.group(2)), _month_index(m.group(1)), None)
    return out


def _month_present(month: int, candidate: str) -> bool:
    low = candidate.lower()
    full, abbr = _EN_MONTHS[month - 1]
    if re.search(rf"\b({full}|{abbr})\b", low):
        return True
    if any(name in candidate for name in NATIVE_MONTHS[month]):
        return True
    return any(d.month == month for d in extract_dates(candidate))


def compare_dates(source: str, candidate: str) -> list[str]:
    """Return the raw source dates whose year/month/day are not all preserved in `candidate`."""
    cand = normalize(candidate)
    cand_numbers = set(number_values(cand))
    problems: list[str] = []
    for d in extract_dates(source):
        ok = d.year in cand_numbers and (d.day is None or d.day in cand_numbers)
        ok = ok and _month_present(d.month, cand)
        if not ok:
            problems.append(d.raw)
    return problems
