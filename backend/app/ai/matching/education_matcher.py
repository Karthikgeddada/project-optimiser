"""Education matching: stated degree vs stated requirement - never inferred."""

from __future__ import annotations

from pydantic import BaseModel

from app.ai.extraction.schemas import JobStructured, ResumeStructured

DEGREE_LEVELS = ["phd", "doctorate", "master", "mba", "bachelor", "degree", "diploma", "certificate"]
LEVEL_RANK = {"phd": 5, "doctorate": 5, "master": 4, "mba": 4, "bachelor": 3, "degree": 2, "diploma": 2, "certificate": 1}


class EducationMatchResult(BaseModel):
    score: float
    required: list[str]
    documented: list[str]
    note: str


def _level(text: str) -> int:
    lowered = (text or "").lower()
    best = 0
    for token, rank in LEVEL_RANK.items():
        if token in lowered:
            best = max(best, rank)
    return best


def _field_overlap(required_text: str, documented_text: str) -> bool:
    req_tokens = {t for t in required_text.lower().replace(",", " ").split() if len(t) > 3}
    doc_tokens = {t for t in documented_text.lower().replace(",", " ").split() if len(t) > 3}
    return bool(req_tokens & doc_tokens)


def match_education(resume: ResumeStructured, job: JobStructured) -> EducationMatchResult:
    required = list(job.education_requirements or [])
    documented = [
        " ".join(filter(None, [e.degree or "", e.field or "", e.institution or ""]))
        for e in resume.education
    ]
    documented = [d for d in documented if d.strip()]

    if not required:
        score = 80.0 if documented else 60.0
        note = ("Education is documented but the job states no requirement."
                if documented else
                "No education requirement stated and no education documented. "
                "Absence in the document is not evidence of absence.")
        return EducationMatchResult(score=score, required=[], documented=documented, note=note)

    if not documented:
        return EducationMatchResult(
            score=0.0, required=required, documented=[],
            note="No education documented in the resume. The absence of education in the "
                 "document is not proof that the candidate lacks it - verify directly.",
        )

    best = 0.0
    for req_text in required:
        req_level = _level(req_text)
        for doc_text in documented:
            doc_level = _level(doc_text)
            if doc_level >= req_level and req_level > 0:
                ratio = 1.0
            elif req_level > 0:
                ratio = doc_level / req_level
            else:
                ratio = 0.8  # requirement mentions education without a clear level
            score = min(100.0, ratio * 100 + (10 if _field_overlap(req_text, doc_text) else 0))
            best = max(best, score)

    return EducationMatchResult(
        score=round(best, 1), required=required, documented=documented,
        note="Documented education compared against the stated requirement.",
    )
