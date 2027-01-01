from pydantic import Field

from app.schemas.common import CamelModel


class JobTextCreate(CamelModel):
    """Body for POST /jobs/text: a pasted job description."""

    text: str = Field(..., min_length=100, max_length=100_000)


class JobResponse(CamelModel):
    id: str
    title: str
    company: str
    fileName: str
    sizeBytes: int = 0
    uploadedAt: str | None = None
    status: str = "active"
    description: str = ""
    requiredSkills: list[str] = []
    preferredSkills: list[str] = []
    resumesAnalysed: int = 0
