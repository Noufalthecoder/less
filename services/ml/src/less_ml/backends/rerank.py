"""bge-reranker-v2-m3 cross-encoder via sentence-transformers."""

from __future__ import annotations


class CrossEncoderEngine:
    def __init__(self, model_name: str, device: str, max_length: int = 512) -> None:
        from sentence_transformers import CrossEncoder

        self._model = CrossEncoder(model_name, device=device, max_length=max_length)

    def score(self, query: str, documents: list[str]) -> list[float]:
        scores = self._model.predict(
            [(query, d) for d in documents], batch_size=16, show_progress_bar=False
        )
        return [float(s) for s in scores]
