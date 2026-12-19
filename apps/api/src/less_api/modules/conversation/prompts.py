"""Short, task-specific prompts (blueprint §14.1 F)."""

from __future__ import annotations

from less_api.llm import ChatMessage
from less_api.retrieval.hybrid import EvidenceChunk

NOT_SPECIFIED = "Not specified in the source."

ANSWER_SYSTEM = f"""You answer a reader's question about a business document.
Use ONLY the numbered evidence. Strict rules:
- If the evidence does not answer the question, say exactly "{NOT_SPECIFIED}" and, in one
  sentence, what the evidence does say on the topic (if anything).
- Never guess or use outside knowledge. Copy numbers, currencies, dates and names exactly.
- After each claim cite its evidence number in square brackets, e.g. [1].
- At most 4 short sentences. No preamble. Answer in English."""


def format_evidence(evidence: list[EvidenceChunk]) -> str:
    lines: list[str] = []
    for i, e in enumerate(evidence, start=1):
        where = ", ".join(
            x for x in (f"p.{e.page_number}" if e.page_number else "", e.section or "") if x
        )
        lines.append(f"[{i}]{f' ({where})' if where else ''} {e.text}")
    return "\n\n".join(lines) if lines else "(no evidence found)"


def answer_messages(
    *,
    question_en: str,
    evidence: list[EvidenceChunk],
    element_text: str | None,
    selected_text: str | None,
    page_title: str,
    history: list[tuple[str, str]],
) -> list[ChatMessage]:
    parts = [f"Evidence:\n{format_evidence(evidence)}", f"Brochure page: {page_title}"]
    if element_text:
        parts.append(f"Element the reader selected:\n{element_text[:1200]}")
    if selected_text:
        parts.append(f"Highlighted text:\n{selected_text[:800]}")
    if history:
        convo = "\n".join(f"{role}: {text[:300]}" for role, text in history[-4:])
        parts.append(f"Recent conversation:\n{convo}")
    parts.append(f"Question: {question_en}")
    return [
        {"role": "system", "content": ANSWER_SYSTEM},
        {"role": "user", "content": "\n\n".join(parts)},
    ]
