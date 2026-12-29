from app.schemas.common import CamelModel


class ResumeResponse(CamelModel):
    id: str
    fileName: str
    sizeBytes: int = 0
    uploadedAt: str | None = None
    candidateName: str | None = None
