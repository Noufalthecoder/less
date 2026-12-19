"""Which generated blocks are locked: pricing, dates and legal statements (blueprint §8.4)."""

from __future__ import annotations

import re
from typing import Any

from less_api.validators import extract_currencies, extract_dates

PRICING_RE = re.compile(
    r"\b(price|pricing|priced|fees?|costs?|discounts?|payments?|invoice|subscription|"
    r"per (?:user|seat|month|year)|tax|gst)\b",
    re.IGNORECASE,
)
LEGAL_RE = re.compile(
    r"\b(liabilit(?:y|ies)|indemn\w*|warrant(?:y|ies)|terminat\w*|governing law|jurisdiction|"
    r"confidential\w*|terms and conditions|contract\w*|agreement|compliance|penalt(?:y|ies)|"
    r"intellectual property|sla|service level)\b",
    re.IGNORECASE,
)


def lock_reason(block_type: str, text: str) -> str | None:
    if block_type == "heading":
        return None
    if extract_currencies(text) or PRICING_RE.search(text):
        return "pricing"
    if extract_dates(text):
        return "date"
    if LEGAL_RE.search(text):
        return "legal"
    return None


def should_lock(block: dict[str, Any], text: str) -> bool:
    return lock_reason(str(block.get("type", "")), text) is not None
