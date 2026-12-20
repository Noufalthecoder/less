"""LLM_PROVIDER=openai: chat and embeddings go to an OpenAI-compatible API with a key."""

from __future__ import annotations

import json

import httpx

from less_api.config import Settings
from less_api.llm.router import ModelRouter
from less_api.llm.types import Task

BASE = "https://llm.test/v1"


def _settings() -> Settings:
    return Settings(
        llm_provider="openai",
        llm_base_url=BASE,
        llm_api_key="k-test",
        llm_reasoning_effort="low",
        llm_max_tokens_headroom=1000,
        embedding_dim=4,
        model_answer="chat-model",
        model_embed="embed-model",
        llm_max_retries=0,
    )


def _router(handler: httpx.MockTransport) -> ModelRouter:
    return ModelRouter(_settings(), client=httpx.AsyncClient(transport=handler))


async def test_chat_uses_hosted_endpoint_with_key() -> None:
    seen: dict[str, object] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization")
        seen["body"] = json.loads(request.content)
        return httpx.Response(200, json={"choices": [{"message": {"content": "hi"}}]})

    result = await _router(httpx.MockTransport(handler)).chat(
        Task.ANSWER, [{"role": "user", "content": "q"}]
    )
    assert result.text == "hi"
    assert seen["url"] == f"{BASE}/chat/completions"
    assert seen["auth"] == "Bearer k-test"
    body = seen["body"]
    assert isinstance(body, dict)
    assert body["model"] == "chat-model"
    assert "options" not in body
    assert body["reasoning_effort"] == "low"
    assert body["max_tokens"] == 400 + 1000


async def test_stream_chat_reads_sse() -> None:
    sse = (
        'data: {"choices":[{"delta":{"content":"Hel"}}]}\n\n'
        'data: {"choices":[{"delta":{"content":"lo"}}]}\n\n'
        "data: [DONE]\n\n"
    )

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, text=sse, headers={"content-type": "text/event-stream"})

    router = _router(httpx.MockTransport(handler))
    pieces = [p async for p in router.stream_chat(Task.ANSWER, [{"role": "user", "content": "q"}])]
    assert "".join(pieces) == "Hello"


async def test_embed_truncates_and_retries_without_dimensions() -> None:
    bodies: list[dict[str, object]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        body = json.loads(request.content)
        bodies.append(body)
        assert str(request.url) == f"{BASE}/embeddings"
        if "dimensions" in body:
            return httpx.Response(400, json={"error": "unknown field"})
        data = [
            {"index": 1, "embedding": [2.0] * 6},
            {"index": 0, "embedding": [1.0] * 6},
        ]
        return httpx.Response(200, json={"data": data})

    vectors = await _router(httpx.MockTransport(handler)).embed(["a", "b"])
    assert vectors == [[1.0] * 4, [2.0] * 4]
    assert [("dimensions" in b) for b in bodies] == [True, False]
