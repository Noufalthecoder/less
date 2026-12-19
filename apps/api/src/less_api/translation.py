"""Translation flow (TECH_STACK §2 multilingual safeguards).

answer in English (qwen2.5) -> gemma3 translates -> deterministic validators
-> on failure retry once at temperature 0 -> still failing: return English with a flag.
Never show an unverified translation.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field

from less_api.config import SUPPORTED_LANGUAGES
from less_api.llm import ChatMessage, LLMError, ModelRouter, Task
from less_api.logging import get_logger
from less_api.validators import Issue, validate_translation

log = get_logger(__name__)


def _translate_messages(text: str, target: str, protected: list[str]) -> list[ChatMessage]:
    lang = SUPPORTED_LANGUAGES[target]
    keep = ", ".join(protected) if protected else "none"
    system = (
        f"You are a professional translator. Translate the user's text from English into {lang}. "
        "Rules: output ONLY the translation, no notes. Write every word in the native script of "
        f"{lang}; never use words from any other language. Copy every number, currency code "
        "(INR, USD), percentage and date exactly as digits. Keep these terms unchanged: "
        f"{keep}. Keep citation markers like [1] unchanged."
    )
    return [{"role": "system", "content": system}, {"role": "user", "content": text}]


@dataclass(slots=True)
class TranslationResult:
    text: str
    language: str
    fallback: bool
    attempts: int
    issues: list[Issue] = field(default_factory=list)


class Translator:
    def __init__(self, router: ModelRouter) -> None:
        self.router = router

    async def translate_answer(
        self,
        english: str,
        target: str,
        *,
        protected_terms: list[str] | None = None,
        org_id: uuid.UUID | None = None,
    ) -> TranslationResult:
        if target == "en":
            return TranslationResult(english, "en", fallback=False, attempts=0)
        protected = protected_terms or []
        issues: list[Issue] = []
        for attempt, temperature in enumerate((None, 0.0), start=1):
            try:
                result = await self.router.chat(
                    Task.TRANSLATE,
                    _translate_messages(english, target, protected),
                    temperature=temperature,
                    org_id=org_id,
                )
            except LLMError as exc:
                log.warning("translation_call_failed", attempt=attempt, error=str(exc))
                continue
            candidate = result.text.strip()
            report = validate_translation(english, candidate, target, protected)
            if report.ok:
                return TranslationResult(candidate, target, fallback=False, attempts=attempt)
            issues = report.issues
            log.info(
                "translation_rejected",
                attempt=attempt,
                language=target,
                issues=[f"{i.kind}:{i.detail}" for i in issues],
            )
        return TranslationResult(english, "en", fallback=True, attempts=2, issues=issues)

    async def to_english(self, text: str, source: str, *, org_id: uuid.UUID | None = None) -> str:
        """Translate a reader's question into English for retrieval and reasoning."""
        if source == "en":
            return text
        lang = SUPPORTED_LANGUAGES.get(source, source)
        messages: list[ChatMessage] = [
            {
                "role": "system",
                "content": f"Translate the user's {lang} text into English. Output ONLY the "
                "English translation. Copy numbers, currency codes and product names exactly.",
            },
            {"role": "user", "content": text},
        ]
        try:
            result = await self.router.chat(
                Task.TRANSLATE, messages, temperature=0.0, org_id=org_id
            )
        except LLMError:
            log.warning("question_translation_failed", language=source)
            return text
        return result.text.strip() or text
