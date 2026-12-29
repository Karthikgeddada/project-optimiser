from typing import Literal

from pydantic import Field, model_validator

from app.schemas.common import CamelModel


class StartAnalysisRequest(CamelModel):
    job_id: str
    resume_ids: list[str] = Field(default_factory=list, max_length=25)
    resume_id: str | None = None  # singular alias

    @model_validator(mode="after")
    def _resolve(self):
        if not self.resume_ids and self.resume_id:
            self.resume_ids = [self.resume_id]
        if not self.resume_ids:
            raise ValueError("Provide resume_id or resume_ids.")
        return self

    def resolved_resume_ids(self) -> list[str]:
        # de-duplicate while preserving order
        seen: set[str] = set()
        out: list[str] = []
        for rid in self.resume_ids:
            if rid not in seen:
                seen.add(rid)
                out.append(rid)
        return out


class StartedAnalysis(CamelModel):
    id: str
    candidateId: str
    candidateName: str | None = None


class StartAnalysisResponse(CamelModel):
    analyses: list[StartedAnalysis]


class AnalysisProgressOut(CamelModel):
    percent: int = 0
    stageIndex: int = 0
    currentStage: str = "queued"


class CancelResponse(CamelModel):
    id: str
    status: str
