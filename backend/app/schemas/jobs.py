from app.schemas.common import CamelModel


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
