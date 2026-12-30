"""OpenRouter chat client for structured JSON extraction (backend only).

The API key never leaves the backend. Responses are parsed defensively and
validated against Pydantic schemas; schema-aware retries repair invalid JSON.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Type

import httpx
from pydantic import BaseModel, ValidationError

from app.core.config import get_settings
from app.core.exceptions import ExternalServiceError, RetryableExternalServiceError
from tenacity import (
    before_sleep_log,
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential_jitter,
)

logger = logging.getLogger(__name__)


def _parse_json_object(raw: str) -> dict[str, Any]:
    """Best-effort parse of a JSON object from an LLM response."""
    text = raw.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass
    first, last = text.find("{"), text.rfind("}")
    if first != -1 and last > first:
        try:
            parsed = json.loads(text[first : last + 1])
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass
    raise ValueError("The AI service returned a malformed response.")


class OpenRouterClient:
    def __init__(self) -> None:
        settings = get_settings()
        self.api_key = settings.openrouter_api_key
        self.model = settings.openrouter_model
        self.timeout = settings.openrouter_timeout_seconds
        self._client = httpx.Client(
            base_url="https://openrouter.ai",
            timeout=self.timeout,
            headers={"Authorization": f"Bearer {self.api_key}"},
        )

    def _complete(self, messages: list[dict[str, str]], feedback: str | None, temperature: float) -> str:
        body: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "response_format": {"type": "json_object"},
        }
        if feedback:
            body["messages"] = messages + [
                {"role": "user", "content": f"Your previous response was invalid. {feedback} Return ONLY a corrected JSON object."}
            ]
        try:
            resp = self._client.post("/api/v1/chat/completions", json=body)
        except httpx.TimeoutException as exc:
            raise RetryableExternalServiceError("The AI service timed out. Please retry.") from exc
        except httpx.HTTPError as exc:
            raise RetryableExternalServiceError("The AI service could not be reached. Please retry.") from exc
        if resp.status_code == 429:
            raise RetryableExternalServiceError("The AI service is rate limited. Please try again shortly.")
        if resp.status_code >= 500:
            raise RetryableExternalServiceError("The AI service returned an error. Please retry.")
        if resp.status_code >= 400:
            raise ExternalServiceError("The AI service returned an error. Please retry.")
        try:
            content = resp.json()["choices"][0]["message"]["content"]
        except (KeyError, IndexError, ValueError) as exc:
            raise ExternalServiceError("The AI service returned an empty response.") from exc
        return content or ""

    def chat_json(
        self,
        system_prompt: str,
        user_prompt: str,
        schema_model: Type[BaseModel],
        *,
        max_attempts: int = 2,
        temperature: float = 0.1,
    ) -> BaseModel:
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ]
        feedback: str | None = None
        last_error: Exception | None = None
        @retry(
            retry=retry_if_exception_type(RetryableExternalServiceError),
            stop=stop_after_attempt(3),
            wait=wait_exponential_jitter(multiplier=0.5, max=4),
            before_sleep=before_sleep_log(logger, logging.WARNING),
            reraise=True,
        )
        def complete_with_backoff() -> str:
            return self._complete(messages, feedback, temperature)

        for _ in range(max_attempts):
            try:
                raw = complete_with_backoff()
                data = _parse_json_object(raw)
                return schema_model.model_validate(data)
            except ExternalServiceError:
                raise  # network / rate-limit / HTTP errors abort immediately
            except (ValidationError, ValueError) as exc:
                last_error = exc
                feedback = "Return JSON matching this schema exactly: " + json.dumps(
                    _schema_digest(schema_model), ensure_ascii=False
                )
        raise ExternalServiceError(
            "The AI service returned data that failed validation. Please retry."
        ) from last_error


def _schema_digest(model: Type[BaseModel]) -> dict[str, Any]:
    return {name: str(field.annotation) for name, field in model.model_fields.items()}


_client: OpenRouterClient | None = None


def get_openrouter_client() -> OpenRouterClient:
    global _client
    if _client is None:
        _client = OpenRouterClient()
    return _client
