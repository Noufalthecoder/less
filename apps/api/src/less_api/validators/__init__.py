"""Deterministic validators run after every rewrite and translation (TECH_STACK §2, §6)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Literal

from less_api.validators.currency import compare_currencies, extract_currencies
from less_api.validators.dates import compare_dates, extract_dates
from less_api.validators.numbers import (
    compare_numbers,
    extract_numbers,
    unsupported_numbers,
)
from less_api.validators.script import check_script
from less_api.validators.terms import compare_protected_terms, source_acronyms

IssueKind = Literal[
    "number_missing",
    "number_extra",
    "currency_missing",
    "date_changed",
    "protected_term_missing",
    "foreign_script",
    "empty_output",
]


@dataclass(frozen=True, slots=True)
class Issue:
    kind: IssueKind
    detail: str


@dataclass(slots=True)
class ValidationReport:
    issues: list[Issue] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.issues

    def as_dict(self) -> dict[str, object]:
        return {
            "ok": self.ok,
            "issues": [{"kind": i.kind, "detail": i.detail} for i in self.issues],
        }


def validate_preservation(
    source: str, candidate: str, protected_terms: list[str] | tuple[str, ...] = ()
) -> ValidationReport:
    """Numbers, currency, dates and protected terms in `source` must be preserved in `candidate`."""
    report = ValidationReport()
    if not candidate.strip():
        report.issues.append(Issue("empty_output", "candidate is empty"))
        return report
    diff = compare_numbers(source, candidate)
    report.issues += [Issue("number_missing", format(v, "f")) for v in diff.missing]
    report.issues += [Issue("number_extra", format(v, "f")) for v in diff.extra]
    report.issues += [Issue("currency_missing", c) for c in compare_currencies(source, candidate)]
    report.issues += [Issue("date_changed", d) for d in compare_dates(source, candidate)]
    report.issues += [
        Issue("protected_term_missing", t)
        for t in compare_protected_terms(source, candidate, protected_terms)
    ]
    return report


def validate_translation(
    source_en: str,
    translated: str,
    language: str,
    protected_terms: list[str] | tuple[str, ...] = (),
) -> ValidationReport:
    """Preservation checks plus the stray-script check for the target language."""
    report = validate_preservation(source_en, translated, protected_terms)
    if language != "en" and translated.strip():
        allowed = set(protected_terms) | source_acronyms(source_en)
        script = check_script(translated, language, allowed_terms=allowed)
        report.issues += [Issue("foreign_script", w) for w in script.offending]
    return report


__all__ = [
    "Issue",
    "ValidationReport",
    "check_script",
    "compare_currencies",
    "compare_dates",
    "compare_numbers",
    "compare_protected_terms",
    "extract_currencies",
    "extract_dates",
    "extract_numbers",
    "unsupported_numbers",
    "validate_preservation",
    "validate_translation",
]
