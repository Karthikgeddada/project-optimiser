"""Resume upload, listing and deletion."""

from __future__ import annotations

from typing import Any

from app.ai.extraction.resume_extractor import extract_resume_structure
from app.ai.openrouter_client import OpenRouterClient
from app.core.exceptions import NotFoundError
from app.core.supabase import SupabaseGateway
from app.document_processing.extract import extract_document_text
from app.document_processing.file_validator import safe_display_name, validate_upload
from app.repositories.analyses import AnalysisRepository
from app.repositories.resumes import ResumeRepository
from app.schemas.resumes import ResumeResponse
from app.services.storage_service import StorageService


class ResumeService:
    def __init__(self, gateway: SupabaseGateway, storage: StorageService,
                 openrouter: OpenRouterClient) -> None:
        self.resumes = ResumeRepository(gateway)
        self.analyses = AnalysisRepository(gateway)
        self.storage = storage
        self.openrouter = openrouter

    def upload(self, *, user_id: str, filename: str, data: bytes, content_type: str) -> ResumeResponse:
        kind = validate_upload(filename, data)
        text = extract_document_text(data, kind)
        safe_name = safe_display_name(filename)
        path = self.storage.store_document(
            kind="resumes", user_id=user_id, filename=safe_name, data=data,
            content_type=content_type or "application/octet-stream",
        )
        row = self.resumes.insert({
            "user_id": user_id,
            "candidate_name": None,
            "original_filename": safe_name,
            "storage_path": path,
            "extracted_text": text,
            "structured_data": {},
        })
        return self._to_response(row)

    def list_resumes(self, *, user_id: str) -> list[dict[str, Any]]:
        return self.resumes.list(user_id=user_id)

    def get_resume(self, *, user_id: str, resume_id: str) -> dict[str, Any]:
        row = self.resumes.get(user_id=user_id, resume_id=resume_id)
        if not row:
            raise NotFoundError("Resume not found.")
        return row

    def delete_resume(self, *, user_id: str, resume_id: str) -> None:
        row = self.get_resume(user_id=user_id, resume_id=resume_id)
        # Dependent analyses (and their reports) are removed explicitly.
        analyses, _ = self.analyses.gateway.select(
            "analyses", eq={"user_id": user_id, "resume_id": resume_id}
        )
        for analysis in analyses:
            self.analyses.gateway.delete("analysis_reports", eq={"analysis_id": analysis["id"]})
        self.analyses.gateway.delete("analyses", eq={"resume_id": resume_id, "user_id": user_id})
        self.resumes.delete(user_id=user_id, resume_id=resume_id)
        self.storage.delete_document(row.get("storage_path") or "")

    def ensure_structured(self, row: dict[str, Any]) -> dict[str, Any]:
        """Parse the resume structure (LLM), caching the result in structured_data."""
        cached = row.get("structured_data") or {}
        if cached.get("extractionStatus") == "ok":
            return cached
        structured = extract_resume_structure(self.openrouter, row.get("extracted_text") or "")
        payload = {
            "extractionStatus": "ok",
            "candidateName": structured.candidate_name,
            "skills": structured.skills,
            "experience": [e.model_dump() for e in structured.experience],
            "projects": [p.model_dump() for p in structured.projects],
            "education": [e.model_dump() for e in structured.education],
            "certifications": [c.model_dump() for c in structured.certifications],
            "evidenceQuotes": structured.evidence_quotes,
        }
        update: dict[str, Any] = {"structured_data": payload}
        if structured.candidate_name and not row.get("candidate_name"):
            update["candidate_name"] = structured.candidate_name
        self.resumes.update(user_id=row["user_id"], resume_id=row["id"], row=update)
        row.update(update)
        return payload

    def _to_response(self, row: dict) -> ResumeResponse:
        structured = row.get("structured_data") or {}
        return ResumeResponse(
            id=row["id"],
            fileName=row.get("original_filename") or "",
            sizeBytes=len((row.get("extracted_text") or "").encode("utf-8")),
            uploadedAt=row.get("created_at"),
            candidateName=row.get("candidate_name") or structured.get("candidateName"),
        )
