from fastapi import APIRouter, Depends, File, UploadFile

from app.api.deps import get_job_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.jobs import JobResponse

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("/upload", response_model=JobResponse, status_code=201)
def upload_job(
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_job_service),
):
    data = file.file.read()
    return service.upload(
        user_id=user.id, filename=file.filename or "", data=data,
        content_type=file.content_type or "",
    )


@router.get("", response_model=list[JobResponse])
def list_jobs(
    status: str | None = None,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_job_service),
):
    return service.list_jobs(user_id=user.id, status=status)


@router.get("/{job_id}", response_model=JobResponse)
def get_job(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_job_service),
):
    return service.get_job(user_id=user.id, job_id=job_id)


@router.delete("/{job_id}", response_model=JobResponse)
def archive_job(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_job_service),
):
    """Soft-archives the job description (retained for history)."""
    return service.archive_job(user_id=user.id, job_id=job_id)
