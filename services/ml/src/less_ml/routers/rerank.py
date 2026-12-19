from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends

from less_ml.backends import RERANKER
from less_ml.deps import AppState, get_state
from less_ml.errors import BadInputError
from less_ml.schemas import RerankRequest, RerankResponse, RerankResult

router = APIRouter(tags=["rerank"])


@router.post("/rerank")
async def rerank(
    body: RerankRequest, state: Annotated[AppState, Depends(get_state)]
) -> RerankResponse:
    settings = state.settings
    if len(body.documents) > settings.rerank_max_documents:
        raise BadInputError(f"at most {settings.rerank_max_documents} documents per request")
    docs = [d[: settings.rerank_max_doc_chars] for d in body.documents]
    top_k = min(body.top_k, len(docs))

    def run(engine: Any) -> list[float]:
        scores: list[float] = engine.score(body.query, docs)
        return scores

    scores: list[float] = await state.registry.run(
        RERANKER, run, limiter=state.limiters["rerank"], timeout=settings.rerank_timeout_seconds
    )
    ranked = sorted(enumerate(scores), key=lambda p: p[1], reverse=True)[:top_k]
    return RerankResponse(results=[RerankResult(index=i, score=s) for i, s in ranked])
