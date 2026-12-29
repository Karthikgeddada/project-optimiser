"""Candidate listing built from resumes and their latest analysis per job."""

from __future__ import annotations

from app.core.supabase import SupabaseGateway
from app.repositories.analyses import AnalysisRepository
from app.repositories.resumes import ResumeRepository


class CandidateService:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.resumes = ResumeRepository(gateway)
        self.analyses = AnalysisRepository(gateway)

    def list_candidates(self, *, user_id: str, job_id: str | None = None,
                        search: str | None = None) -> list[dict]:
        resumes = self.resumes.list(user_id=user_id)
        out = []
        for resume in resumes:
            analyses = self.analyses.gateway.select(
                "analyses", eq={"user_id": user_id, "resume_id": resume["id"]}
            )[0]
            if job_id:
                analyses = [a for a in analyses if a.get("job_id") == job_id]
            latest = None
            for analysis in analyses:
                if latest is None or str(analysis.get("created_at")) > str(latest.get("created_at")):
                    latest = analysis
            if job_id and latest is None:
                continue  # only candidates analysed for this job
            filename = resume.get("original_filename") or ""
            name = (
                resume.get("candidate_name")
                or (resume.get("structured_data") or {}).get("candidateName")
                or filename.rsplit(".", 1)[0]
                or "Candidate"
            )
            if search:
                term = search.lower()
                if term not in name.lower() and term not in filename.lower():
                    continue
            status = "not_analysed"
            if latest:
                status = latest.get("status") or "not_analysed"
                if status == "queued":
                    status = "processing"
            out.append({
                "id": f"{resume['id']}:{(latest or {}).get('job_id') or '-'}",
                "name": name,
                "resumeId": resume["id"],
                "resumeFileName": filename,
                "jobId": (latest or {}).get("job_id"),
                "matchScore": (latest or {}).get("match_score"),
                "analysisId": (latest or {}).get("id"),
                "analysisStatus": status,
            })
        out.sort(key=lambda c: c["name"].lower())
        return out
