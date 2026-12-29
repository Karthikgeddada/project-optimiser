"""Evidence-based skill matching: demonstrated / related / not_demonstrated."""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from app.ai.extraction.schemas import ResumeStructured
from app.ai.matching.skill_normalizer import normalise, related_targets

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?;])\s+|\n+")


def _split_sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENTENCE_SPLIT.split(text or "") if s.strip()]


def _find_evidence(sentence_haystack: list[str], pattern: re.Pattern[str]) -> str | None:
    for sentence in sentence_haystack:
        if pattern.search(sentence):
            return sentence[:240]
    return None


@dataclass
class SkillMatchResult:
    skill: str
    required: bool
    status: str  # demonstrated | related | not_demonstrated
    evidence: str | None = None
    related_to: list[str] = field(default_factory=list)


def _pattern_for(canonical: str) -> re.Pattern[str] | None:
    escaped = re.escape(canonical)
    return re.compile(rf"(?<![\w+#]){escaped}(?![\w+#])", re.IGNORECASE)


def match_skills(
    job_skills: list[tuple[str, bool]],
    resume: ResumeStructured,
    resume_text: str,
) -> list[SkillMatchResult]:
    """Match each required/preferred JD skill against the resume.

    - demonstrated: the skill (or a known synonym) appears in the resume with evidence.
    - related: only curated technology families count; never conflated with demonstrated.
    - not_demonstrated: no evidence found - this is NOT a claim that the candidate lacks it.
    """
    sentences = _split_sentences(resume_text or "")
    extras: list[str] = []
    for entry in resume.experience:
        extras.append(entry.summary or "")
        extras.extend(entry.technologies or [])
    for project in resume.projects:
        extras.append(project.description or "")
        extras.extend(project.technologies or [])
    extras.extend(resume.skills or [])
    extras.extend(resume.evidence_quotes or [])

    sentence_haystack = sentences + extras
    haystack_text = " ".join(extras) + " " + (resume_text or "")

    results: list[SkillMatchResult] = []
    seen: set[str] = set()
    for skill, required in job_skills:
        canonical = normalise(skill)
        if not canonical or canonical in seen:
            continue
        seen.add(canonical)
        pattern = _pattern_for(canonical)
        evidence = _find_evidence(sentence_haystack, pattern) if pattern else None
        haystack_hit = bool(pattern and pattern.search(haystack_text))
        if evidence or haystack_hit:
            results.append(SkillMatchResult(
                skill=skill, required=required, status="demonstrated",
                evidence=evidence or f"Skill listed in the resume: {canonical}",
            ))
            continue
        related = related_targets(skill)
        related_hits: list[str] = []
        for target in sorted(related):
            t_pattern = _pattern_for(target)
            if t_pattern and (t_pattern.search(haystack_text) or _find_evidence(sentence_haystack, t_pattern)):
                related_hits.append(target)
        if related_hits:
            results.append(SkillMatchResult(
                skill=skill, required=required, status="related",
                evidence=_find_evidence(sentence_haystack, _pattern_for(related_hits[0])),
                related_to=related_hits,
            ))
        else:
            results.append(SkillMatchResult(
                skill=skill, required=required, status="not_demonstrated", evidence=None,
            ))
    return results
