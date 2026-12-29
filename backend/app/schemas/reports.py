from typing import Literal

from app.schemas.common import CamelModel


class SkillMatchOut(CamelModel):
    skill: str
    required: bool
    status: Literal["demonstrated", "related", "not_demonstrated"]
    evidence: str | None = None


class ExperienceOut(CamelModel):
    years: float
    summary: str
    alignment: str


class EvidenceItemOut(CamelModel):
    claim: str
    source: str


class AnalysisReport(CamelModel):
    overallScore: float
    interpretation: str
    breakdown: dict[str, float]
    skills: list[SkillMatchOut]
    relevantExperience: ExperienceOut
    projectAlignment: str
    educationAlignment: str
    strengths: list[str]
    improvements: list[str]
    evidence: list[EvidenceItemOut]
    recommendations: list[str]
    isMockData: bool = False
    methodologyNote: str | None = None
