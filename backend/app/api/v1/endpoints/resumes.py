from fastapi import APIRouter, Depends, File, UploadFile

from app.api.deps import get_resume_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.resumes import ResumeResponse

router = APIRouter(prefix="/resumes", tags=["resumes"])


@router.post("/upload", response_model=ResumeResponse, status_code=201)
def upload_resume(
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_resume_service),
):
    data = file.file.read()
    return service.upload(
        user_id=user.id, filename=file.filename or "", data=data,
        content_type=file.content_type or "",
    )


@router.get("", response_model=list[ResumeResponse])
def list_resumes(
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_resume_service),
):
    return [service._to_response(row) for row in service.list_resumes(user_id=user.id)]


@router.delete("/{resume_id}", status_code=204)
def delete_resume(
    resume_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_resume_service),
):
    service.delete_resume(user_id=user.id, resume_id=resume_id)
