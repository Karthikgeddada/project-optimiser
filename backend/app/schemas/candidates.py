from typing import Literal

from app.schemas.common import CamelModel

CandidateStatus = Literal["not_analysed", "processing", "completed", "failed", "cancelled"]


class CandidateResponse(CamelModel):
    id: str
    name: str
    resumeId: str
    resumeFileName: str
    jobId: str | None = None
    matchScore: float | None = None
    analysisId: str | None = None
    analysisStatus: CandidateStatus = "not_analysed"


class CompareCandidateResponse(CamelModel):
    candidateId: str
    candidateName: str
    resumeFileName: str
    analysisId: str
    overallScore: float
    requiredSkillsCoverage: float
    preferredSkillsCoverage: float
    relevantExperience: float
    projectRelevance: float
    education: float
    missingEvidence: list[str]
    strengths: list[str]
