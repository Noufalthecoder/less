"""Unicode normalisation helpers shared by validators."""

from __future__ import annotations

import unicodedata

_ZERO_WIDTH = dict.fromkeys(map(ord, "\u200b\u200c\u200d\u2060\ufeff"))


def normalize(text: str) -> str:
    """NFC-normalise, drop zero-width joiners and map any Unicode decimal digit to ASCII."""
    text = unicodedata.normalize("NFC", text).translate(_ZERO_WIDTH)
    out: list[str] = []
    for ch in text:
        if ch.isdigit() and not ("0" <= ch <= "9"):
            try:
                out.append(str(unicodedata.decimal(ch)))
                continue
            except ValueError:
                pass
        out.append(ch)
    return "".join(out)
