from fastapi import APIRouter, Depends, Query

from app.api.deps import get_analysis_service, get_candidate_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.candidates import CandidateResponse, CompareCandidateResponse

router = APIRouter(tags=["candidates", "comparison"])


@router.get("/candidates", response_model=list[CandidateResponse])
def list_candidates(
    search: str | None = Query(default=None),
    jobId: str | None = Query(default=None),
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_candidate_service),
):
    rows = service.list_candidates(user_id=user.id, job_id=jobId, search=search)
    return [CandidateResponse(**row) for row in rows]


@router.get("/jobs/{job_id}/candidates", response_model=list[CandidateResponse])
def job_candidates(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_candidate_service),
):
    rows = service.list_candidates(user_id=user.id, job_id=job_id)
    return [CandidateResponse(**row) for row in rows]


@router.get("/jobs/{job_id}/comparison", response_model=list[CompareCandidateResponse])
def compare_candidates(
    job_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_analysis_service),
):
    """Completed analyses for a job, ordered by computed score (transparent ordering)."""
    rows = service.compare_candidates(user_id=user.id, job_id=job_id)
    rows.sort(key=lambda r: r["overallScore"], reverse=True)
    return [CompareCandidateResponse(**row) for row in rows]
