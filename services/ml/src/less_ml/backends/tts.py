"""Text-to-speech: Kokoro-82M (English) and ai4bharat Indic Parler-TTS (Indian languages)."""

from __future__ import annotations

from typing import Any

KOKORO_LANGS = {"en"}
# Recommended speakers from the indic-parler-tts model card.
INDIC_SPEAKERS = {
    "hi": "Divya",
    "ta": "Jaya",
    "ml": "Anjali",
}
INDIC_LANGS = set(INDIC_SPEAKERS)

# Voice style by stakeholder: CEO = professional, PM = conversational, developer = technical.
STYLES = ("professional", "conversational", "technical")
DEFAULT_STYLE = "professional"
# Kokoro: (voice, speed)
KOKORO_STYLE = {
    "professional": ("af_heart", 0.95),
    "conversational": ("af_bella", 1.05),
    "technical": ("am_michael", 1.0),
}
# Indic Parler-TTS: delivery description per style
INDIC_STYLE = {
    "professional": "a measured, confident pace with a formal, authoritative tone",
    "conversational": "a relaxed, friendly pace with a warm, expressive tone",
    "technical": "a steady, precise pace with a neutral, clearly articulated tone",
}
SUPPORTED_LANGS = KOKORO_LANGS | INDIC_LANGS


def _ensure_torch_jit_script() -> None:
    """torch>=2.16 removed torch.jit.script; spaCy's curated-transformers plugin (pulled in by
    misaki/kokoro) still decorates a helper with it at import time. Scripting is only an
    optimisation there, so fall back to the plain function."""
    import torch

    if not hasattr(torch.jit, "script"):

        def script(obj: Any = None, *_args: Any, **_kwargs: Any) -> Any:
            return obj

        torch.jit.script = script  # type: ignore[attr-defined]


class KokoroEngine:
    sample_rate = 24_000

    def __init__(self, device: str, voice: str = "af_heart", lang_code: str = "a") -> None:
        _ensure_torch_jit_script()
        from kokoro import KPipeline

        self._voice = voice
        self._pipeline = KPipeline(lang_code=lang_code, device=device)

    def synthesize(
        self, text: str, language: str, style: str = DEFAULT_STYLE
    ) -> tuple[Any, int]:
        import numpy as np

        voice, speed = KOKORO_STYLE.get(style, KOKORO_STYLE[DEFAULT_STYLE])
        chunks = []
        for _graphemes, _phonemes, audio in self._pipeline(text, voice=voice, speed=speed):
            if audio is not None:
                chunks.append(np.asarray(audio.cpu() if hasattr(audio, "cpu") else audio))
        samples = np.concatenate(chunks) if chunks else np.zeros(0, dtype=np.float32)
        return samples, self.sample_rate


class IndicParlerEngine:
    def __init__(self, model_name: str, device: str) -> None:
        from parler_tts import ParlerTTSForConditionalGeneration
        from transformers import AutoTokenizer

        self._device = device
        self._model = ParlerTTSForConditionalGeneration.from_pretrained(model_name).to(device)
        self._tokenizer = AutoTokenizer.from_pretrained(model_name)
        self._desc_tokenizer = AutoTokenizer.from_pretrained(
            self._model.config.text_encoder._name_or_path
        )
        self.sample_rate = int(self._model.config.sampling_rate)

    def synthesize(
        self, text: str, language: str, style: str = DEFAULT_STYLE
    ) -> tuple[Any, int]:
        import torch

        speaker = INDIC_SPEAKERS.get(language, "Divya")
        delivery = INDIC_STYLE.get(style, INDIC_STYLE[DEFAULT_STYLE])
        description = (
            f"{speaker} speaks with {delivery}, in a clear, close-sounding voice "
            "and very clear audio quality, with no background noise."
        )
        desc = self._desc_tokenizer(description, return_tensors="pt").to(self._device)
        prompt = self._tokenizer(text, return_tensors="pt").to(self._device)
        with torch.inference_mode():
            generation = self._model.generate(
                input_ids=desc.input_ids,
                attention_mask=desc.attention_mask,
                prompt_input_ids=prompt.input_ids,
                prompt_attention_mask=prompt.attention_mask,
            )
        return generation.cpu().numpy().squeeze(), self.sample_rate
