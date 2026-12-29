"""LLM extraction of the resume structure. Never invents absent information."""

from __future__ import annotations

from app.ai.extraction.schemas import ResumeStructured
from app.ai.openrouter_client import OpenRouterClient

_MAX_CHARS = 14000

SYSTEM_PROMPT = """You are a precise information extraction engine for recruitment screening.
Extract ONLY information that is literally present in the resume text below.

Absolute rules:
- NEVER invent, infer or guess facts that are not in the text.
- If a field is absent from the text (e.g. the candidate name is missing), return null or omit it.
- skills: technologies, tools and competencies the resume actually mentions, as written.
- experience: include start_date and end_date ONLY as they appear (e.g. "Mar 2021", "2019", "present").
- evidence_quotes: 3-6 short VERBATIM quotes from the resume that best evidence key skills.
- Do not normalise, translate or expand skill names.
Return ONLY a JSON object matching the requested schema."""


def extract_resume_structure(client: OpenRouterClient, resume_text: str) -> ResumeStructured:
    text = resume_text[:_MAX_CHARS]
    return client.chat_json(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=f"Resume text:\n\n{text}",
        schema_model=ResumeStructured,
    )
