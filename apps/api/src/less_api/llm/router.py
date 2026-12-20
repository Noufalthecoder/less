"""ModelRouter: task -> model routing over Ollama's OpenAI-compatible API (vLLM-ready).

Routing (TECH_STACK §2):
  answer / generate / rewrite -> qwen2.5:7b-instruct
  translate                   -> gemma3:4b
  classify                    -> llama3.2:latest
  embed                       -> bge-m3   (Ollama /api/embed)
  vision                      -> moondream (Ollama /api/generate with images)

Every call has a timeout, retries with exponential backoff, a max-token cap, and is
recorded to llm_calls. Structured output uses JSON mode and is validated by Pydantic.
"""

from __future__ import annotations

import asyncio
import base64
import json
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from typing import Any, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from less_api.config import Settings
from less_api.llm.recorder import CallRecord, LLMCallRecorder, NullRecorder
from less_api.llm.types import ChatMessage, LLMError, LLMResult, Task
from less_api.logging import get_logger

log = get_logger(__name__)

T = TypeVar("T", bound=BaseModel)
R = TypeVar("R")

MAX_TOKENS: dict[Task, int] = {
    Task.ANSWER: 400,
    Task.GENERATE: 1500,
    Task.ANALYSE: 1000,
    Task.REWRITE: 600,
    Task.TRANSLATE: 800,
    Task.CLASSIFY: 120,
    Task.VISION: 200,
}

DEFAULT_TEMPERATURE: dict[Task, float] = {
    Task.ANSWER: 0.1,
    Task.GENERATE: 0.3,
    Task.ANALYSE: 0.0,
    Task.REWRITE: 0.3,
    Task.TRANSLATE: 0.2,
    Task.CLASSIFY: 0.0,
    Task.VISION: 0.1,
}

_RETRY_STATUS = {408, 425, 429, 500, 502, 503, 504}


def routing_table(settings: Settings) -> dict[Task, str]:
    return {
        Task.ANSWER: settings.model_answer,
        Task.GENERATE: settings.model_generate,
        Task.ANALYSE: settings.model_generate,
        Task.REWRITE: settings.model_rewrite,
        Task.TRANSLATE: settings.model_translate,
        Task.CLASSIFY: settings.model_classify,
        Task.EMBED: settings.model_embed,
        Task.VISION: settings.model_vision,
    }


def _is_retryable(exc: BaseException) -> bool:
    if isinstance(exc, httpx.HTTPStatusError):
        return exc.response.status_code in _RETRY_STATUS
    return isinstance(exc, httpx.TransportError)


def extract_json_object(text: str) -> Any:
    """Parse JSON, tolerating code fences or prose around a single top-level object."""
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`")
        text = text.split("\n", 1)[1] if "\n" in text else text
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            return json.loads(text[start : end + 1])
        raise


class ModelRouter:
    def __init__(
        self,
        settings: Settings,
        *,
        client: httpx.AsyncClient | None = None,
        recorder: LLMCallRecorder | None = None,
    ) -> None:
        self.settings = settings
        self.routes = routing_table(settings)
        # Absolute URLs everywhere so a shared client (and a test MockTransport) can be injected.
        self._base = settings.ollama_base_url.rstrip("/")
        self._hosted = settings.hosted_llm
        self._hosted_base = settings.llm_base_url.rstrip("/")
        self._chat_url = (
            f"{self._hosted_base}/chat/completions"
            if self._hosted
            else f"{self._base}/v1/chat/completions"
        )
        self._headers = settings.llm_headers
        self._client = client or httpx.AsyncClient(
            timeout=httpx.Timeout(settings.llm_timeout_s, connect=settings.llm_connect_timeout_s),
        )
        self._owns_client = client is None
        self.recorder: LLMCallRecorder = recorder or NullRecorder()

    async def aclose(self) -> None:
        if self._owns_client:
            await self._client.aclose()

    def model_for(self, task: Task) -> str:
        return self.routes[task]

    # ------------------------------------------------------------------ internals
    async def _with_retries(self, fn: Callable[[], Awaitable[R]]) -> R:
        attempts = self.settings.llm_max_retries + 1
        for attempt in range(attempts):
            try:
                return await fn()
            except Exception as exc:
                if attempt + 1 >= attempts or not _is_retryable(exc):
                    raise
                delay = self.settings.llm_backoff_base_s * (2**attempt)
                log.warning("llm_retry", attempt=attempt + 1, delay_s=delay, error=str(exc))
                await asyncio.sleep(delay)
        raise AssertionError("unreachable")

    async def _record(
        self,
        task: Task,
        model: str,
        started: float,
        *,
        org_id: uuid.UUID | None,
        prompt_tokens: int | None = None,
        completion_tokens: int | None = None,
        error: str | None = None,
    ) -> int:
        latency_ms = int((time.perf_counter() - started) * 1000)
        await self.recorder.record(
            CallRecord(
                task=task.value,
                model=model,
                latency_ms=latency_ms,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                success=error is None,
                error=error,
                organisation_id=org_id,
            )
        )
        return latency_ms

    def _chat_payload(
        self,
        task: Task,
        messages: list[ChatMessage],
        *,
        temperature: float | None,
        max_tokens: int | None,
        json_mode: bool,
        stream: bool,
    ) -> dict[str, Any]:
        cap = MAX_TOKENS.get(task, 512)
        payload: dict[str, Any] = {
            "model": self.model_for(task),
            "messages": list(messages),
            "temperature": DEFAULT_TEMPERATURE.get(task, 0.2)
            if temperature is None
            else temperature,
            "max_tokens": min(max_tokens or cap, cap),
            "stream": stream,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}
        if self._hosted:
            payload["max_tokens"] += self.settings.llm_max_tokens_headroom
            if self.settings.llm_reasoning_effort:
                payload["reasoning_effort"] = self.settings.llm_reasoning_effort
            return payload
        # Ollama's OpenAI endpoint defaults to a 2k window; documents need the configured one.
        payload["options"] = {"num_ctx": self.settings.llm_num_ctx}
        if stream:
            payload["stream_options"] = {"include_usage": True}
        return payload

    # ------------------------------------------------------------------ public API
    async def chat(
        self,
        task: Task,
        messages: list[ChatMessage],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
        org_id: uuid.UUID | None = None,
    ) -> LLMResult:
        payload = self._chat_payload(
            task,
            messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=json_mode,
            stream=False,
        )
        model = payload["model"]
        started = time.perf_counter()

        async def call() -> dict[str, Any]:
            resp = await self._client.post(self._chat_url, json=payload, headers=self._headers)
            resp.raise_for_status()
            data: dict[str, Any] = resp.json()
            return data

        try:
            data = await self._with_retries(call)
        except Exception as exc:
            await self._record(task, model, started, org_id=org_id, error=repr(exc))
            raise LLMError(f"{task.value} call to {model} failed: {exc}") from exc
        usage = data.get("usage") or {}
        text = (data.get("choices") or [{}])[0].get("message", {}).get("content") or ""
        latency = await self._record(
            task,
            model,
            started,
            org_id=org_id,
            prompt_tokens=usage.get("prompt_tokens"),
            completion_tokens=usage.get("completion_tokens"),
        )
        return LLMResult(
            text=text,
            model=model,
            prompt_tokens=usage.get("prompt_tokens"),
            completion_tokens=usage.get("completion_tokens"),
            latency_ms=latency,
        )

    async def stream_chat(
        self,
        task: Task,
        messages: list[ChatMessage],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
        org_id: uuid.UUID | None = None,
    ) -> AsyncIterator[str]:
        """Yield text deltas. Retries only happen before the first token is produced."""
        payload = self._chat_payload(
            task,
            messages,
            temperature=temperature,
            max_tokens=max_tokens,
            json_mode=False,
            stream=True,
        )
        model = payload["model"]
        started = time.perf_counter()
        usage: dict[str, Any] = {}
        attempts = self.settings.llm_max_retries + 1
        produced = False
        for attempt in range(attempts):
            try:
                async with self._client.stream(
                    "POST", self._chat_url, json=payload, headers=self._headers
                ) as resp:
                    resp.raise_for_status()
                    async for line in resp.aiter_lines():
                        if not line.startswith("data:"):
                            continue
                        data = line[5:].strip()
                        if data == "[DONE]":
                            break
                        chunk = json.loads(data)
                        if chunk.get("usage"):
                            usage = chunk["usage"]
                        for choice in chunk.get("choices") or []:
                            delta = (choice.get("delta") or {}).get("content")
                            if delta:
                                produced = True
                                yield delta
                break
            except Exception as exc:
                if produced or attempt + 1 >= attempts or not _is_retryable(exc):
                    await self._record(task, model, started, org_id=org_id, error=repr(exc))
                    raise LLMError(f"{task.value} stream from {model} failed: {exc}") from exc
                await asyncio.sleep(self.settings.llm_backoff_base_s * (2**attempt))
        await self._record(
            task,
            model,
            started,
            org_id=org_id,
            prompt_tokens=usage.get("prompt_tokens"),
            completion_tokens=usage.get("completion_tokens"),
        )

    async def chat_json(
        self,
        task: Task,
        messages: list[ChatMessage],
        schema: type[T],
        *,
        temperature: float | None = None,
        max_tokens: int | None = None,
        org_id: uuid.UUID | None = None,
        repair_attempts: int = 1,
    ) -> T:
        """JSON-mode call validated by `schema`; on invalid output, re-ask once with the error."""
        convo = list(messages)
        last_error = ""
        for _ in range(repair_attempts + 1):
            result = await self.chat(
                task,
                convo,
                temperature=temperature,
                max_tokens=max_tokens,
                json_mode=True,
                org_id=org_id,
            )
            try:
                return schema.model_validate(extract_json_object(result.text))
            except (ValidationError, json.JSONDecodeError, ValueError) as exc:
                last_error = str(exc)[:800]
                log.warning("llm_json_invalid", task=task.value, error=last_error)
                convo = [
                    *messages,
                    {"role": "assistant", "content": result.text[:2000]},
                    {
                        "role": "user",
                        "content": "That output was invalid: "
                        f"{last_error}\nReturn ONLY corrected JSON matching the schema.",
                    },
                ]
                temperature = 0.0
        raise LLMError(f"{task.value}: structured output invalid after retries: {last_error}")

    async def embed(
        self, texts: list[str], *, org_id: uuid.UUID | None = None, batch_size: int = 32
    ) -> list[list[float]]:
        model = self.model_for(Task.EMBED)
        if self._hosted:
            return await self._embed_hosted(texts, model, org_id=org_id, batch_size=batch_size)
        vectors: list[list[float]] = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            started = time.perf_counter()

            async def call(batch: list[str] = batch) -> dict[str, Any]:
                resp = await self._client.post(
                    f"{self._base}/api/embed",
                    json={"model": model, "input": batch, "truncate": True},
                )
                resp.raise_for_status()
                data: dict[str, Any] = resp.json()
                return data

            try:
                data = await self._with_retries(call)
            except Exception as exc:
                await self._record(Task.EMBED, model, started, org_id=org_id, error=repr(exc))
                raise LLMError(f"embedding failed: {exc}") from exc
            embs = data.get("embeddings") or []
            if len(embs) != len(batch):
                raise LLMError("embedding count mismatch")
            await self._record(
                Task.EMBED,
                model,
                started,
                org_id=org_id,
                prompt_tokens=data.get("prompt_eval_count"),
            )
            vectors.extend(embs)
        return vectors

    async def _embed_hosted(
        self, texts: list[str], model: str, *, org_id: uuid.UUID | None, batch_size: int
    ) -> list[list[float]]:
        """OpenAI-style /embeddings. Vectors are cut to EMBEDDING_DIM (the pgvector column
        size); models that accept `dimensions` return that size directly."""
        dim = self.settings.embedding_dim
        url = f"{self._hosted_base}/embeddings"
        vectors: list[list[float]] = []
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            started = time.perf_counter()

            async def call(batch: list[str] = batch) -> dict[str, Any]:
                body: dict[str, Any] = {"model": model, "input": batch, "dimensions": dim}
                resp = await self._client.post(url, json=body, headers=self._headers)
                if resp.status_code == 400:  # service that rejects `dimensions`
                    del body["dimensions"]
                    resp = await self._client.post(url, json=body, headers=self._headers)
                resp.raise_for_status()
                data: dict[str, Any] = resp.json()
                return data

            try:
                data = await self._with_retries(call)
            except Exception as exc:
                await self._record(Task.EMBED, model, started, org_id=org_id, error=repr(exc))
                raise LLMError(f"embedding failed: {exc}") from exc
            rows = sorted(data.get("data") or [], key=lambda r: r.get("index", 0))
            embs = [list(r.get("embedding") or []) for r in rows]
            if len(embs) != len(batch):
                raise LLMError("embedding count mismatch")
            if any(len(e) < dim for e in embs):
                raise LLMError(
                    f"embedding model {model} returns fewer than {dim} dimensions "
                    "(EMBEDDING_DIM must match the database column)"
                )
            await self._record(
                Task.EMBED,
                model,
                started,
                org_id=org_id,
                prompt_tokens=(data.get("usage") or {}).get("prompt_tokens"),
            )
            vectors.extend(e[:dim] for e in embs)
        return vectors

    async def caption_image(
        self,
        image: bytes,
        *,
        prompt: str = "Describe this chart or image factually in two sentences.",
        org_id: uuid.UUID | None = None,
    ) -> str:
        model = self.model_for(Task.VISION)
        if self._hosted:
            raise LLMError("image captions are only available with the Ollama runtime")
        started = time.perf_counter()
        payload = {
            "model": model,
            "prompt": prompt,
            "images": [base64.b64encode(image).decode()],
            "stream": False,
            "options": {"num_predict": MAX_TOKENS[Task.VISION], "temperature": 0.1},
        }

        async def call() -> dict[str, Any]:
            resp = await self._client.post(f"{self._base}/api/generate", json=payload)
            resp.raise_for_status()
            data: dict[str, Any] = resp.json()
            return data

        try:
            data = await self._with_retries(call)
        except Exception as exc:
            await self._record(Task.VISION, model, started, org_id=org_id, error=repr(exc))
            raise LLMError(f"vision caption failed: {exc}") from exc
        await self._record(
            Task.VISION,
            model,
            started,
            org_id=org_id,
            prompt_tokens=data.get("prompt_eval_count"),
            completion_tokens=data.get("eval_count"),
        )
        return str(data.get("response", "")).strip()

    async def ping(self) -> bool:
        try:
            if self._hosted:
                resp = await self._client.get(
                    f"{self._hosted_base}/models", headers=self._headers, timeout=5.0
                )
            else:
                resp = await self._client.get(f"{self._base}/api/tags", timeout=2.0)
            return resp.status_code == 200
        except httpx.HTTPError:
            return False
