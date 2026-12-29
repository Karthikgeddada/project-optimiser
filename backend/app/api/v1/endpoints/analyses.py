from fastapi import APIRouter, BackgroundTasks, Depends, Query

from app.api.deps import get_analysis_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.analyses import CancelResponse, StartAnalysisRequest, StartAnalysisResponse
from app.schemas.common import PaginatedResponse

router = APIRouter(prefix="/analyses", tags=["analyses"])


@router.post("", status_code=202, response_model=StartAnalysisResponse)
def start_analysis(
    request: StartAnalysisRequest,
    background: BackgroundTasks,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_analysis_service),
    worker=Depends(__import__("app.api.deps", fromlist=["get_worker"]).get_worker),
):
    """Create one analysis per resume; the pipeline runs in the background.

    The HTTP request never waits for processing to finish.
    """
    started = service.create_analyses(
        user_id=user.id, job_id=request.job_id, resume_ids=request.resolved_resume_ids()
    )
    for analysis in started:
        background.add_task(worker.enqueue, analysis_id=analysis.id, user_id=user.id)
    return StartAnalysisResponse(analyses=started)


@router.get("", response_model=PaginatedResponse)
def list_analyses(
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=50, alias="pageSize"),
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_analysis_service),
):
    rows, total = service.list_analyses(
        user_id=user.id, status=status, page=page, page_size=page_size
    )
    items = [_analysis_out(row, service) for row in rows]
    if search:
        term = search.lower()
        items = [
            item for item in items
            if term in (item.get("candidateName") or "").lower()
            or term in (item.get("jobTitle") or "").lower()
            or term in (item.get("resumeFileName") or "").lower()
        ]
        total = len(items)
    return PaginatedResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/{analysis_id}")
def get_analysis(
    analysis_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_analysis_service),
):
    return _analysis_out(service.get_analysis(user_id=user.id, analysis_id=analysis_id), service)


@router.post("/{analysis_id}/cancel", response_model=CancelResponse)
def cancel_analysis(
    analysis_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
    service=Depends(get_analysis_service),
):
    row = service.cancel_analysis(user_id=user.id, analysis_id=analysis_id)
    return CancelResponse(id=row["id"], status=row["status"])


def _analysis_out(row: dict, service) -> dict:
    """Map an analysis row to the frontend's camelCase Analysis shape."""
    report = row.get("report")
    progress = row.get("progress") or {"percent": 0, "stageIndex": 0, "currentStage": "queued"}
    stage_key = progress.get("currentStage") or row.get("current_stage") or "queued"
    out = {
        "id": row["id"],
        "jobId": row.get("job_id"),
        "candidateId": row.get("resume_id"),
        "candidateName": row.get("candidate_name") or "",
        "resumeFileName": row.get("resume_file_name") or "",
        "status": row.get("status"),
        "createdAt": row.get("created_at"),
        "completedAt": row.get("completed_at"),
        "progress": {
            "percent": progress.get("percent", 0),
            "stageIndex": progress.get("stageIndex", 0),
            "currentStage": stage_key,
        },
        "errorMessage": row.get("error_message"),
        "result": report,
    }
    job = service.jobs.get(user_id=row["user_id"], job_id=row.get("job_id") or "")
    resume = service.resumes.get(user_id=row["user_id"], resume_id=row.get("resume_id") or "")
    if job:
        out["jobTitle"] = job.get("title")
        out["company"] = job.get("company_name") or ""
    if resume:
        out["resumeFileName"] = resume.get("original_filename") or ""
        out["candidateName"] = (
            resume.get("candidate_name")
            or out["candidateName"]
            or (out["resumeFileName"].rsplit(".", 1)[0] if out["resumeFileName"] else "Candidate")
        )
    return out
