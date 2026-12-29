"""LLM extraction of the job-description structure."""

from __future__ import annotations

from app.ai.extraction.schemas import JobStructured
from app.ai.openrouter_client import OpenRouterClient

_MAX_CHARS = 14000

SYSTEM_PROMPT = """You are a precise information extraction engine for job descriptions.
Extract ONLY information that is literally present in the job description text below.

Absolute rules:
- NEVER invent, infer or guess facts that are not in the text.
- If the company name is absent, return null.
- required_skills: skills the posting marks as required/must-have (or clearly central).
- preferred_skills: skills marked nice-to-have/bonus/desirable.
- min_years_experience: the minimum years of experience stated; null if not stated.
- Do not normalise or expand skill names.
Return ONLY a JSON object matching the requested schema."""


def extract_jd_structure(client: OpenRouterClient, jd_text: str) -> JobStructured:
    text = jd_text[:_MAX_CHARS]
    return client.chat_json(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=f"Job description text:\n\n{text}",
        schema_model=JobStructured,
    )
