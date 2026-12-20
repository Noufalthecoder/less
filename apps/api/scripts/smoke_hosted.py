"""Live check of the hosted model API (no database needed).

    LLM_PROVIDER=openai LLM_API_KEY=... MODEL_ANSWER=... MODEL_EMBED=... \
        uv run python scripts/smoke_hosted.py
"""

from __future__ import annotations

import asyncio

from pydantic import BaseModel

from less_api.config import get_settings
from less_api.llm.router import ModelRouter
from less_api.llm.types import Task


class Fact(BaseModel):
    city: str
    country: str


async def main() -> None:
    s = get_settings()
    router = ModelRouter(s)
    print("provider:", s.llm_provider, "| chat:", s.model_answer, "| embed:", s.model_embed)
    print("ping:", await router.ping())
    msg = [{"role": "user", "content": "Reply with exactly: hello"}]
    print("chat:", repr((await router.chat(Task.CLASSIFY, msg)).text))
    stream = [p async for p in router.stream_chat(Task.ANSWER, msg)]
    print("stream:", repr("".join(stream)))
    fact = await router.chat_json(
        Task.ANALYSE,
        [{"role": "user", "content": 'Return JSON {"city": ..., "country": ...} for Paris.'}],
        Fact,
    )
    print("json:", fact)
    vecs = await router.embed(["hello world", "second text"])
    print("embed:", len(vecs), "vectors of", len(vecs[0]), "dims (need", s.embedding_dim, ")")
    await router.aclose()


if __name__ == "__main__":
    asyncio.run(main())
