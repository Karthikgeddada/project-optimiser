"""Job description upload, listing and archive."""

from __future__ import annotations

import logging

from app.ai.extraction.jd_extractor import extract_jd_structure
from app.ai.extraction.schemas import JobStructured
from app.ai.openrouter_client import OpenRouterClient
from app.core.config import get_settings
from app.core.exceptions import NotFoundError, UploadError
from app.core.supabase import SupabaseGateway
from app.document_processing.extract import extract_document_text
from app.document_processing.file_validator import safe_display_name, validate_upload
from app.document_processing.text_cleaner import clean_text, is_useful_text
from app.repositories.analyses import AnalysisRepository
from app.repositories.jobs import JobRepository
from app.schemas.jobs import JobResponse
from app.services.storage_service import StorageService

logger = logging.getLogger(__name__)


class JobService:
    def __init__(self, gateway: SupabaseGateway, storage: StorageService,
                 openrouter: OpenRouterClient) -> None:
        self.jobs = JobRepository(gateway)
        self.analyses = AnalysisRepository(gateway)
        self.storage = storage
        self.openrouter = openrouter

    def upload(self, *, user_id: str, filename: str, data: bytes, content_type: str) -> JobResponse:
        kind = validate_upload(filename, data)
        text = extract_document_text(data, kind)
        safe_name = safe_display_name(filename)
        path = self.storage.store_document(
            kind="jobs", user_id=user_id, filename=safe_name, data=data,
            content_type=content_type or "application/octet-stream",
        )
        structured, structured_row = self._extract_structure(text)

        row = self.jobs.insert({
            "user_id": user_id,
            "title": (structured.job_title if structured else None) or safe_name.rsplit(".", 1)[0],
            "company_name": structured.company if structured else "",
            "original_filename": safe_name,
            "storage_path": path,
            "extracted_text": text,
            "structured_data": structured_row,
        })
        return self._to_response(row)

    def create_from_text(self, *, user_id: str, text: str) -> JobResponse:
        """Create a job description from pasted plain text (no file upload)."""
        cleaned = clean_text(text or "")
        if not is_useful_text(cleaned, min_chars=100):
            raise UploadError(
                "The pasted job description is too short or empty. Paste the full text."
            )
        data = cleaned.encode("utf-8")
        if len(data) > get_settings().max_upload_size_bytes:
            limit = get_settings().max_upload_size_mb
            raise UploadError(f"The pasted text exceeds the {limit} MB limit.")

        filename = safe_display_name("pasted-job-description.txt")
        path = self.storage.store_document(
            kind="jobs", user_id=user_id, filename=filename, data=data,
            content_type="text/plain",
        )
        structured, structured_row = self._extract_structure(cleaned)

        row = self.jobs.insert({
            "user_id": user_id,
            "title": (structured.job_title if structured else None) or "Pasted job description",
            "company_name": structured.company if structured else "",
            "original_filename": filename,
            "storage_path": path,
            "extracted_text": cleaned,
            "structured_data": structured_row,
        })
        return self._to_response(row)

    def _extract_structure(self, text: str) -> tuple[JobStructured | None, dict]:
        """AI structuring is best-effort: the job is still saved on failure."""
        try:
            structured = extract_jd_structure(self.openrouter, text)
            payload = {
                "extractionStatus": "ok",
                "jobTitle": structured.job_title,
                "company": structured.company,
                "description": structured.role_summary,
                "requiredSkills": structured.required_skills,
                "preferredSkills": structured.preferred_skills,
                "minYearsExperience": structured.min_years_experience,
                "educationRequirements": structured.education_requirements,
                "responsibilities": structured.responsibilities,
                "qualifications": structured.qualifications,
            }
            return structured, payload
        except Exception:
            logger.warning("AI structuring failed; saving the job without structure.", exc_info=True)
            return None, {
                "extractionStatus": "unavailable",
                "extractionError": "AI structuring is temporarily unavailable; "
                                   "the document text was saved and can be re-processed.",
            }

    def list_jobs(self, *, user_id: str, status: str | None = None) -> list[JobResponse]:
        return [self._to_response(row) for row in self.jobs.list(user_id=user_id, status=status)]

    def get_job(self, *, user_id: str, job_id: str) -> JobResponse:
        row = self.jobs.get(user_id=user_id, job_id=job_id)
        if not row:
            raise NotFoundError("Job description not found.")
        return self._to_response(row)

    def archive_job(self, *, user_id: str, job_id: str) -> JobResponse:
        rows = self.jobs.update(user_id=user_id, job_id=job_id, row={"status": "archived"})
        if not rows:
            raise NotFoundError("Job description not found.")
        return self._to_response(rows[0])

    def _to_response(self, row: dict) -> JobResponse:
        structured = row.get("structured_data") or {}
        analyses = self.analyses.list_for_job(user_id=row["user_id"], job_id=row["id"])
        analysed = sum(1 for a in analyses if a.get("status") != "cancelled")
        description = structured.get("description") or ""
        if not description and row.get("extracted_text"):
            description = row["extracted_text"][:400]
        return JobResponse(
            id=row["id"],
            title=row.get("title") or "Untitled role",
            company=row.get("company_name") or "",
            fileName=row.get("original_filename") or "",
            sizeBytes=len((row.get("extracted_text") or "").encode("utf-8")),
            uploadedAt=row.get("created_at"),
            status=row.get("status", "active"),
            description=description,
            requiredSkills=structured.get("requiredSkills") or [],
            preferredSkills=structured.get("preferredSkills") or [],
            resumesAnalysed=analysed,
        )
