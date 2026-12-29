"""Deterministic weighted scoring. The LLM NEVER computes or modifies scores."""

from __future__ import annotations

from pydantic import BaseModel, field_validator, model_validator

# ------------------------------------------------------------------
# Single source of truth for weights. Adjust HERE only.
# Must sum to 1.0. Validated at every calculation.
# ------------------------------------------------------------------
WEIGHTS: dict[str, float] = {
    "requiredSkills": 0.40,
    "preferredSkills": 0.15,
    "relevantExperience": 0.20,
    "projectRelevance": 0.15,
    "education": 0.10,
}
RELATED_CREDIT = 0.5  # related skills earn half credit; never full credit

CATEGORY_LABELS = {
    "requiredSkills": "Required skills",
    "preferredSkills": "Preferred skills",
    "relevantExperience": "Relevant experience",
    "projectRelevance": "Project relevance",
    "education": "Education",
}


def validate_weights() -> None:
    if any(w < 0 for w in WEIGHTS.values()):
        raise ValueError("Score weights must be non-negative.")
    if abs(sum(WEIGHTS.values()) - 1.0) > 1e-9:
        raise ValueError("Score weights must sum to 1.0.")


class ScoreBreakdown(BaseModel):
    requiredSkills: float
    preferredSkills: float
    relevantExperience: float
    projectRelevance: float
    education: float

    @model_validator(mode="after")
    def _check_ranges(self):
        for name, value in self.model_dump().items():
            if not 0.0 <= value <= 100.0:
                raise ValueError(f"Score out of range for {name}: {value}")
        return self


class ScoreResult(BaseModel):
    overall: float
    breakdown: ScoreBreakdown
    weights: dict[str, float]
    interpretation: str
    methodology_note: str

    @field_validator("overall")
    @classmethod
    def _check_overall(cls, v):
        if not 0.0 <= v <= 100.0:
            raise ValueError(f"Overall score out of range: {v}")
        return v


def _coverage(skill_results, required: bool) -> float:
    pool = [s for s in skill_results if s.required == required]
    if not pool:
        return 0.0
    credit = sum(
        1.0 if s.status == "demonstrated" else RELATED_CREDIT if s.status == "related" else 0.0
        for s in pool
    )
    return round(credit / len(pool) * 100, 1)


def _interpretation(overall: float) -> str:
    if overall >= 75:
        return "Strong demonstrated alignment with the role requirements."
    if overall >= 55:
        return "Reasonable alignment with some gaps worth reviewing."
    if overall >= 40:
        return "Partial alignment; several requirements are not demonstrated in the resume."
    return "Limited demonstrated alignment. Treat this as a signal to review the resume manually, not as a rejection."


METHODOLOGY_NOTE = (
    "Scores are computed deterministically in Python: required skills 40%, "
    "preferred skills 15%, relevant experience 20%, project relevance 15%, education 10%. "
    "Skills count only when evidenced in the resume; related technologies earn half credit. "
    "Missing information is treated as not demonstrated, never as a negative signal. "
    "This score is decision support for recruiters only."
)


def calculate_score(
    *,
    skill_results,
    experience_result,
    project_result,
    education_result,
) -> ScoreResult:
    validate_weights()
    breakdown = ScoreBreakdown(
        requiredSkills=_coverage(skill_results, required=True),
        preferredSkills=_coverage(skill_results, required=False),
        relevantExperience=round(experience_result.score, 1),
        projectRelevance=round(project_result.score, 1),
        education=round(education_result.score, 1),
    )
    overall = round(
        sum(getattr(breakdown, category) * weight for category, weight in WEIGHTS.items()), 1
    )
    return ScoreResult(
        overall=min(max(overall, 0.0), 100.0),
        breakdown=breakdown,
        weights=dict(WEIGHTS),
        interpretation=_interpretation(overall),
        methodology_note=METHODOLOGY_NOTE,
    )
