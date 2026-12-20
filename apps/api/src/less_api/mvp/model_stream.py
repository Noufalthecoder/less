"""Token streaming for the MVP chat/rewrite routes: Ollama's native /api/chat, or an
OpenAI-compatible /chat/completions when LLM_PROVIDER=openai."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from typing import Any

from less_api.mvp.state import MvpState


class ModelStreamError(Exception):
    """The model service answered, but with an error. `str(exc)` is safe to show."""


async def stream_text(
    state: MvpState,
    model: str,
    messages: list[dict[str, str]],
    *,
    temperature: float,
    max_tokens: int | None = None,
) -> AsyncIterator[str]:
    s = state.settings
    if s.hosted_llm:
        payload: dict[str, Any] = {
            "model": model,
            "messages": messages,
            "stream": True,
            "temperature": temperature,
            "max_tokens": (max_tokens or 800) + s.llm_max_tokens_headroom,
        }
        if s.llm_reasoning_effort:
            payload["reasoning_effort"] = s.llm_reasoning_effort
        url = f"{s.llm_base_url.rstrip('/')}/chat/completions"
    else:
        options: dict[str, Any] = {"temperature": temperature, "num_ctx": s.llm_num_ctx}
        if max_tokens is not None:
            options["num_predict"] = max_tokens
        payload = {"model": model, "messages": messages, "stream": True, "options": options}
        url = f"{s.ollama_base_url}/api/chat"

    async with state.http.stream("POST", url, json=payload, headers=s.llm_headers) as resp:
        if resp.status_code != 200:
            body = (await resp.aread()).decode(errors="replace")[:200]
            raise ModelStreamError(f"Model error {resp.status_code}: {body}")
        async for line in resp.aiter_lines():
            if not line.strip():
                continue
            if s.hosted_llm:
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                chunk = json.loads(data)
                if chunk.get("error"):
                    raise ModelStreamError(str(chunk["error"]))
                for choice in chunk.get("choices") or []:
                    piece = (choice.get("delta") or {}).get("content")
                    if piece:
                        yield piece
                continue
            chunk = json.loads(line)
            if chunk.get("error"):
                raise ModelStreamError(str(chunk["error"]))
            piece = chunk.get("message", {}).get("content", "")
            if piece:
                yield piece
            if chunk.get("done"):
                break
