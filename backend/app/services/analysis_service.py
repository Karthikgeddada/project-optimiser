"""Analysis lifecycle: creation, polling, cancellation, history, comparison."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from app.core.exceptions import NotFoundError
from app.core.supabase import SupabaseGateway
from app.repositories.analyses import AnalysisRepository
from app.repositories.jobs import JobRepository
from app.repositories.resumes import ResumeRepository
from app.schemas.analyses import StartedAnalysis
from app.workers.stages import QUEUED
from app.core.config import get_settings


class AnalysisService:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.analyses = AnalysisRepository(gateway)
        self.jobs = JobRepository(gateway)
        self.resumes = ResumeRepository(gateway)
        self.gateway = gateway

    def create_analyses(self, *, user_id: str, job_id: str, resume_ids: list[str]) -> list[StartedAnalysis]:
        job = self.jobs.get(user_id=user_id, job_id=job_id)
        if not job:
            raise NotFoundError("Job description not found.")
        started: list[StartedAnalysis] = []
        for resume_id in resume_ids:
            resume = self.resumes.get(user_id=user_id, resume_id=resume_id)
            if not resume:
                raise NotFoundError(f"Resume {resume_id} not found.")
            row = self.analyses.insert({
                "user_id": user_id,
                "job_id": job_id,
                "resume_id": resume_id,
                "status": "processing",
                "progress": QUEUED,
                "current_stage": "queued",
            })
            started.append(StartedAnalysis(
                id=row["id"],
                candidateId=resume_id,
                candidateName=(
                    resume.get("candidate_name")
                    or (resume.get("structured_data") or {}).get("candidateName")
                    or (resume.get("original_filename") or "Candidate").rsplit(".", 1)[0]
                ),
            ))
        return started

    def get_analysis(self, *, user_id: str, analysis_id: str) -> dict:
        row = self.analyses.get(user_id=user_id, analysis_id=analysis_id)
        if not row:
            raise NotFoundError("Analysis not found.")
        self._apply_stuck_timeout(row)
        row = self.analyses.get(user_id=user_id, analysis_id=analysis_id) or row
        if row.get("status") == "completed":
            row["report"] = self.analyses.get_report(analysis_id=analysis_id)
        return row

    def list_analyses(self, *, user_id: str, status: str | None = None,
                      page: int = 1, page_size: int = 10):
        page = max(1, page)
        page_size = max(1, min(page_size, 50))
        rows, total = self.analyses.list(
            user_id=user_id, status=status,
            limit=page_size, offset=(page - 1) * page_size, count=True,
        )
        return rows, total or 0

    def cancel_analysis(self, *, user_id: str, analysis_id: str) -> dict:
        row = self.analyses.get(user_id=user_id, analysis_id=analysis_id)
        if not row:
            raise NotFoundError("Analysis not found.")
        if row.get("status") in {"completed", "failed", "cancelled"}:
            return row  # terminal states are immutable
        rows = self.analyses.update(analysis_id=analysis_id, user_id=user_id, row={
            "status": "cancelled",
            "error_message": "Cancelled by the recruiter.",
            "progress": None,
            "current_stage": "cancelled",
        })
        return rows[0] if rows else row

    def compare_candidates(self, *, user_id: str, job_id: str) -> list[dict]:
        job = self.jobs.get(user_id=user_id, job_id=job_id)
        if not job:
            raise NotFoundError("Job description not found.")
        rows = self.analyses.list_for_job(user_id=user_id, job_id=job_id)
        out = []
        for row in rows:
            if row.get("status") != "completed":
                continue
            report = self.analyses.get_report(analysis_id=row["id"])
            if not report:
                continue
            resume = self.resumes.get(user_id=user_id, resume_id=row["resume_id"]) or {}
            breakdown = report.get("breakdown") or {}
            required = [s for s in report.get("skills") or [] if s.get("required")]
            out.append({
                "candidateId": row.get("resume_id"),
                "candidateName": (
                    resume.get("candidate_name")
                    or report.get("candidateName")
                    or (resume.get("original_filename") or "Candidate").rsplit(".", 1)[0]
                ),
                "resumeFileName": resume.get("original_filename") or "",
                "analysisId": row["id"],
                "overallScore": report.get("overallScore") or 0.0,
                "requiredSkillsCoverage": breakdown.get("requiredSkills", 0.0),
                "preferredSkillsCoverage": breakdown.get("preferredSkills", 0.0),
                "relevantExperience": breakdown.get("relevantExperience", 0.0),
                "projectRelevance": breakdown.get("projectRelevance", 0.0),
                "education": breakdown.get("education", 0.0),
                "missingEvidence": [s.get("skill") for s in required if s.get("status") == "not_demonstrated"],
                "strengths": report.get("strengths") or [],
            })
        return out

    def _apply_stuck_timeout(self, row: dict) -> None:
        """Processing rows older than the stuck threshold are reported as failed."""
        if row.get("status") != "processing":
            return
        created = row.get("created_at")
        if not created:
            return
        try:
            created_at = datetime.fromisoformat(created.replace("Z", "+00:00"))
        except ValueError:
            return
        threshold = timedelta(minutes=get_settings().stuck_analysis_minutes)
        if datetime.now(timezone.utc) - created_at > threshold:
            self.analyses.update(analysis_id=row["id"], user_id=row.get("user_id"), row={
                "status": "failed",
                "error_message": "Processing was interrupted (server restart). Please run the scan again.",
            })
            row["status"] = "failed"
            row["error_message"] = "Processing was interrupted (server restart). Please run the scan again."
