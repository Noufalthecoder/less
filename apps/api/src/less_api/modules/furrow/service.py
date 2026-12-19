"""Furrow source-level analysis: deterministic heuristics first, then llama3.2 classification
only for sections the heuristics flagged (blueprint §6.1, §14.1 E)."""

from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from less_api.db.models import DocumentSection, DocumentVersion, FrictionFinding, SourceChunk
from less_api.errors import NotFoundError
from less_api.llm import ChatMessage, LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.modules.furrow.heuristics import (
    HeuristicFinding,
    check_table,
    check_text,
    defined_acronyms,
)

log = get_logger(__name__)

MAX_LLM_SECTIONS = 15

LLMCategory = Literal[
    "ambiguous_clause",
    "missing_assumption",
    "unexplained_metric",
    "conflicting_information",
    "undefined_terminology",
    "none",
]

TREATMENTS: dict[str, str] = {
    "ambiguous_clause": "highlight_limitation",
    "missing_assumption": "ask_author",
    "unexplained_metric": "add_definition",
    "conflicting_information": "ask_author",
    "undefined_terminology": "add_definition",
}


class SectionClassification(BaseModel):
    category: LLMCategory
    severity: Literal["low", "medium", "high"] = "low"
    explanation: str = ""


def _classify_messages(title: str, text: str) -> list[ChatMessage]:
    return [
        {
            "role": "system",
            "content": "You label reading friction in business documents. Reply with JSON "
            '{"category": one of ["ambiguous_clause","missing_assumption","unexplained_metric",'
            '"conflicting_information","undefined_terminology","none"], "severity": "low"|"medium"|'
            '"high", "explanation": one short sentence}. Use "none" if the text is clear.',
        },
        {"role": "user", "content": f"Section: {title}\n\n{text[:2500]}"},
    ]


async def analyse_version(
    db: AsyncSession, router: ModelRouter, version_id: uuid.UUID, *, use_llm: bool = True
) -> int:
    version = await db.get(DocumentVersion, version_id)
    if version is None:
        raise NotFoundError("Document version not found")
    org = version.organisation_id
    sections = list(
        (
            await db.scalars(
                select(DocumentSection)
                .where(DocumentSection.document_version_id == version_id)
                .order_by(DocumentSection.ordinal)
            )
        ).all()
    )
    chunks = list(
        (
            await db.scalars(
                select(SourceChunk).where(SourceChunk.document_version_id == version_id)
            )
        ).all()
    )
    full_text = "\n\n".join(s.text for s in sections)
    defined = defined_acronyms(full_text)

    findings: list[HeuristicFinding] = []
    for s in sections:
        text_only = "\n\n".join(c.text for c in chunks if c.section_id == s.id and c.kind == "text")
        for f in check_text(text_only, defined=defined):
            f.section_key = s.id
            findings.append(f)
    for c in chunks:
        table = (c.meta or {}).get("table")
        if c.kind == "table" and isinstance(table, dict):
            for f in check_table(table.get("columns", []), table.get("rows", [])):
                f.section_key, f.chunk_key = c.section_id, c.id
                findings.append(f)

    llm_findings: list[tuple[uuid.UUID, SectionClassification]] = []
    if use_llm:
        flagged = list(dict.fromkeys(f.section_key for f in findings if f.section_key))
        by_id = {s.id: s for s in sections}
        for sid in flagged[:MAX_LLM_SECTIONS]:
            sec = by_id[sid]
            try:
                result = await router.chat_json(
                    Task.CLASSIFY,
                    _classify_messages(sec.title, sec.text),
                    SectionClassification,
                    org_id=org,
                )
            except LLMError as exc:
                log.warning("furrow_classify_failed", section_id=str(sid), error=str(exc))
                continue
            if result.category != "none":
                llm_findings.append((sid, result))

    await db.execute(
        delete(FrictionFinding).where(FrictionFinding.document_version_id == version_id)
    )
    for f in findings:
        db.add(
            FrictionFinding(
                organisation_id=org,
                document_version_id=version_id,
                section_id=f.section_key,
                chunk_id=f.chunk_key,
                category=f.category,
                severity=f.severity,
                explanation=f.explanation,
                treatment=f.treatment,
                detector="heuristic",
                details=f.details,
            )
        )
    for sid, cls in llm_findings:
        db.add(
            FrictionFinding(
                organisation_id=org,
                document_version_id=version_id,
                section_id=sid,
                category=cls.category,
                severity=cls.severity,
                explanation=cls.explanation or cls.category.replace("_", " "),
                treatment=TREATMENTS.get(cls.category),
                detector="llm",
            )
        )
    await db.commit()
    total = len(findings) + len(llm_findings)
    log.info("friction_analysed", version_id=str(version_id), findings=total)
    return total
