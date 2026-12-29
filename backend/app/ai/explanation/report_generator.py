"""LLM narrative generation.

The narrative EXPLAINS the Python-computed score - it never recomputes or
modifies it. Absolute rules are enforced in the prompt and again by the
report validator.
"""

from __future__ import annotations

import json

from pydantic import BaseModel, Field, field_validator

from app.ai.openrouter_client import OpenRouterClient

_RESUME_EXCERPT = 6000
_JD_EXCERPT = 4000
_MATCHING_DIGEST = 6000

SYSTEM_PROMPT = """You are a recruitment report writer. You explain an existing score that was
computed deterministically by the system. You NEVER calculate, change or question the score.

Absolute rules:
- Only use the provided candidate facts (resume excerpt + matching results). Never invent anything.
- NEVER say a candidate "lacks" a skill because it is absent from the resume. Say "not evidenced" or "not demonstrated".
- No comments on age, gender, ethnicity, religion, disability, family status or any protected characteristic.
- strengths must be traceable to the provided evidence.
- improvements must be about the resume's presentation or evidence, not the candidate's worth.
- Write in neutral, professional English. Return ONLY a JSON object."""


class ReportNarrative(BaseModel):
    summary: str
    strengths: list[str]
    improvements: list[str]
    recommendations: list[str]
    relevant_experience_summary: str
    project_alignment: str
    education_alignment: str

    @field_validator("summary", "relevant_experience_summary", "project_alignment", "education_alignment")
    @classmethod
    def _non_empty(cls, v: str) -> str:
        if not (v or "").strip():
            raise ValueError("narrative fields must not be empty")
        return v.strip()

    @field_validator("strengths", "improvements", "recommendations")
    @classmethod
    def _non_empty_list(cls, v: list[str]) -> list[str]:
        cleaned = [item.strip() for item in v if (item or "").strip()]
        if not cleaned:
            raise ValueError("list fields must not be empty")
        return cleaned


def generate_report_narrative(
    client: OpenRouterClient,
    *,
    candidate_name: str,
    job_title: str,
    resume_text: str,
    job_text: str,
    matching: dict,
) -> ReportNarrative:
    digest = json.dumps(matching, ensure_ascii=False)[:_MATCHING_DIGEST]
    user_prompt = (
        f"Candidate: {candidate_name}\nRole: {job_title}\n\n"
        f"Matching results (authoritative; the score is already computed):\n{digest}\n\n"
        f"Resume excerpt:\n{resume_text[:_RESUME_EXCERPT]}\n\n"
        f"Job description excerpt:\n{job_text[:_JD_EXCERPT]}\n\n"
        "Write the narrative JSON."
    )
    return client.chat_json(
        system_prompt=SYSTEM_PROMPT, user_prompt=user_prompt, schema_model=ReportNarrative
    )


def fallback_narrative(candidate_name: str, job_title: str, score_result) -> ReportNarrative:
    """Deterministic narrative used when the LLM is unavailable - never blocks the pipeline."""
    breakdown = score_result.breakdown
    demonstrated = round(breakdown.requiredSkills)
    strengths = [
        f"{demonstrated}% of the required skills are evidenced in the resume."
        if demonstrated else "Processing completed; see the per-category breakdown below."
    ]
    return ReportNarrative(
        summary=f"Automated summary for {candidate_name} against {job_title}: "
                f"overall demonstrated alignment {score_result.overall}/100.",
        strengths=strengths,
        improvements=["Add concrete, evidenced examples for the skills required by this role."],
        recommendations=["Review the resume directly; this narrative was generated without AI assistance."],
        relevant_experience_summary="See the experience breakdown in the report.",
        project_alignment="See the project relevance category in the report.",
        education_alignment="See the education category in the report.",
    )
