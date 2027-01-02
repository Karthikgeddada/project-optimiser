"""Analysis pipeline worker (in-process for the MVP).

Structure note: all business logic lives in run_pipeline; enqueue() is the
only scheduling-aware part, so swapping to a durable queue later touches
only enqueue() and the HTTP layer.
"""

from __future__ import annotations

import logging
import time
from datetime import datetime, timezone

import structlog

from app.ai.explanation.report_generator import (
    ReportNarrative,
    fallback_narrative,
    generate_report_narrative,
)
from app.ai.extraction.schemas import ResumeStructured
from app.ai.matching.education_matcher import match_education
from app.ai.matching.experience_matcher import match_experience
from app.ai.matching.project_matcher import match_projects
from app.ai.matching.skill_matcher import match_skills
from app.ai.openrouter_client import OpenRouterClient
from app.ai.scoring.score_calculator import calculate_score
from app.ai.validation.report_validator import validate_and_clean_report
from app.core.exceptions import AppError, DocumentExtractionError
from app.core.supabase import SupabaseGateway
from app.document_processing.extract import extract_document_text
from app.document_processing.file_validator import sniff_kind
from app.document_processing.text_cleaner import clean_text
from app.repositories.analyses import AnalysisRepository
from app.repositories.jobs import JobRepository
from app.repositories.resumes import ResumeRepository
from app.schemas.reports import AnalysisReport
from app.services.job_service import JobService
from app.services.resume_service import ResumeService
from app.services.storage_service import StorageService
from app.workers.stages import progress_for_stage

logger = logging.getLogger(__name__)
stage_logger = structlog.get_logger(__name__)


class AnalysisWorker:
    def __init__(self, gateway: SupabaseGateway, openrouter: OpenRouterClient) -> None:
        self.gateway = gateway
        self.openrouter = openrouter
        self.analyses = AnalysisRepository(gateway)
        self.jobs = JobRepository(gateway)
        self.resumes = ResumeRepository(gateway)
        self.storage = StorageService(gateway)
        self.job_service = JobService(gateway, self.storage, openrouter)
        self.resume_service = ResumeService(gateway, self.storage, openrouter)

    # ---------- scheduling ----------

    def enqueue(self, *, analysis_id: str, user_id: str) -> None:
        try:
            self.run_pipeline(analysis_id=analysis_id, user_id=user_id)
        except Exception:
            logger.exception("Analysis %s failed", analysis_id)
            self._fail(analysis_id, user_id,
                       "Processing failed while running the analysis pipeline.")

    def _document_text(self, row: dict, user_id: str) -> str:
        """Text of a stored job/resume document, resilient to storage issues.

        The text is already captured in the database at upload time; prefer a
        fresh re-extraction of the stored object, but fall back to that saved
        text whenever the object can't be fetched or parsed.
        """
        path = row.get("storage_path") or ""
        try:
            data = self.storage.fetch_document(path=path, owner_id=user_id)
            kind = sniff_kind(data) or "text"
            text = extract_document_text(data, kind)
            if text.strip():
                return text
            raise DocumentExtractionError("Re-extraction produced no text.")
        except Exception:
            fallback = clean_text(row.get("extracted_text") or "")
            if not fallback:
                raise DocumentExtractionError(
                    "The stored document could not be read and no uploaded text "
                    "is available. Please re-upload the document."
                )
            logger.warning(
                "Stored document %s could not be re-extracted; using the text "
                "captured at upload.", path, exc_info=True,
            )
            return fallback

    # ---------- pipeline ----------

    def run_pipeline(self, *, analysis_id: str, user_id: str) -> None:
        pipeline_start = time.perf_counter()
        stage_start = time.perf_counter()

        def advance(stage: str) -> None:
            nonlocal stage_start
            self.analyses.update(analysis_id=analysis_id, row={
                "progress": progress_for_stage(stage),
                "current_stage": stage,
            })
            stage_start = time.perf_counter()

        def complete_stage(stage: str) -> None:
            stage_logger.info(
                "analysis_stage_completed",
                analysis_id=analysis_id,
                stage=stage,
                duration_seconds=round(time.perf_counter() - stage_start, 3),
            )

        def cancelled() -> bool:
            row = self.analyses.get(user_id=user_id, analysis_id=analysis_id)
            return bool(row and row.get("status") == "cancelled")

        # --- validating ---
        advance("validating")
        analysis = self.analyses.get(user_id=user_id, analysis_id=analysis_id)
        if not analysis:
            return
        job = self.jobs.get(user_id=user_id, job_id=analysis["job_id"])
        resume = self.resumes.get(user_id=user_id, resume_id=analysis["resume_id"])
        if not job or not resume:
            return self._fail(analysis_id, user_id, "The job description or resume is no longer available.")

        # --- extracting ---
        advance("extracting")
        try:
            jd_text = self._document_text(job, user_id)
            resume_text = self._document_text(resume, user_id)
        except AppError as exc:
            return self._fail(analysis_id, user_id, exc.message)

        complete_stage("extracting")

        # --- structuring ---
        advance("structuring")
        try:
            resume_structured = self._structured_resume(resume)
            jd_structured = self.job_service._extract_structure(jd_text)[0]
            if jd_structured is None:
                from app.ai.extraction.jd_extractor import extract_jd_structure
                jd_structured = extract_jd_structure(self.openrouter, jd_text)
        except AppError as exc:
            return self._fail(
                analysis_id, user_id,
                "The AI service could not structure the documents. Please retry.",
            )

        complete_stage("structuring")

        # --- matching ---
        advance("matching")
        skill_results = match_skills(
            [(s, True) for s in jd_structured.required_skills]
            + [(s, False) for s in jd_structured.preferred_skills],
            resume_structured, resume_text,
        )
        experience_result = match_experience(resume_structured, jd_structured.min_years_experience)
        project_result = match_projects(resume_structured, jd_structured)
        education_result = match_education(resume_structured, jd_structured)
        if cancelled():
            return

        complete_stage("matching")

        # --- scoring (pure Python; the LLM never computes scores) ---
        advance("scoring")
        score = calculate_score(
            skill_results=skill_results,
            experience_result=experience_result,
            project_result=project_result,
            education_result=education_result,
        )
        if cancelled():
            return

        complete_stage("scoring")

        # --- explanation (narrative only; falls back to deterministic text) ---
        advance("report")
        demonstrated = sum(1 for s in skill_results if s.status == "demonstrated")
        related = sum(1 for s in skill_results if s.status == "related")
        matching_digest = {
            "overallScore": score.overall,
            "breakdown": score.breakdown.model_dump(),
            "skills": {
                "demonstrated": [s.skill for s in skill_results if s.status == "demonstrated"],
                "related": [s.skill for s in skill_results if s.status == "related"],
                "notDemonstrated": [s.skill for s in skill_results if s.status == "not_demonstrated"],
            },
            "experience": {
                "documentedYears": experience_result.documented_years,
                "requiredYears": experience_result.required_years,
                "note": experience_result.note,
            },
            "projects": {
                "count": project_result.project_count,
                "best": project_result.best_project,
                "note": project_result.note,
            },
            "education": {"documented": education_result.documented, "note": education_result.note},
        }
        candidate_name = (
            resume.get("candidate_name")
            or resume_structured.candidate_name
            or (resume.get("original_filename") or "Candidate").rsplit(".", 1)[0]
        )
        try:
            narrative = generate_report_narrative(
                self.openrouter,
                candidate_name=candidate_name,
                job_title=job.get("title") or "the role",
                resume_text=resume_text,
                job_text=jd_text,
                matching=matching_digest,
            )
        except Exception:
            narrative = fallback_narrative(candidate_name, job.get("title") or "the role", score)
        if cancelled():
            return

        complete_stage("report")

        # --- validation + persistence ---
        advance("validation")
        evidence = []
        for skill in skill_results:
            if skill.status in {"demonstrated", "related"} and skill.evidence:
                evidence.append({"claim": skill.evidence, "source": f"Resume - {skill.skill}"})
        report = AnalysisReport(
            overallScore=score.overall,
            interpretation=f"{narrative.summary}\n\n{score.interpretation}",
            breakdown=score.breakdown.model_dump(),
            skills=[{
                "skill": s.skill, "required": s.required,
                "status": s.status, "evidence": s.evidence,
            } for s in skill_results],
            relevantExperience={
                "years": experience_result.documented_years,
                "summary": narrative.relevant_experience_summary
                + (f" ({experience_result.note})" if experience_result.note else ""),
                "alignment": "meets" if experience_result.meets_requirement else "partial",
            },
            projectAlignment=narrative.project_alignment
            + (f" {project_result.note}" if project_result.note else ""),
            educationAlignment=narrative.education_alignment
            + (f" {education_result.note}" if education_result.note else ""),
            strengths=narrative.strengths,
            improvements=narrative.improvements,
            evidence=evidence[:8],
            recommendations=narrative.recommendations,
            isMockData=False,
            methodologyNote=score.methodology_note,
        )
        cleaned = validate_and_clean_report(report.model_dump(), resume_text)

        self.analyses.upsert_report(analysis_id=analysis_id, user_id=user_id, report=cleaned)
        now = datetime.now(timezone.utc).isoformat()
        self.analyses.update(analysis_id=analysis_id, row={
            "status": "completed",
            "match_score": score.overall,
            "progress": progress_for_stage("validation"),
            "current_stage": "validation",
            "completed_at": now,
            "error_message": None,
        })
        complete_stage("validation")
        stage_logger.info(
            "analysis_pipeline_completed",
            analysis_id=analysis_id,
            duration_seconds=round(time.perf_counter() - pipeline_start, 3),
        )

    # ---------- helpers ----------

    def _structured_resume(self, resume: dict) -> ResumeStructured:
        payload = self.resume_service.ensure_structured(resume)
        return ResumeStructured(
            candidate_name=payload.get("candidateName"),
            skills=payload.get("skills") or [],
            experience=payload.get("experience") or [],
            projects=payload.get("projects") or [],
            education=payload.get("education") or [],
            certifications=payload.get("certifications") or [],
            evidence_quotes=payload.get("evidenceQuotes") or [],
        )

    def _fail(self, analysis_id: str, user_id: str, message: str) -> None:
        self.analyses.update(analysis_id=analysis_id, row={
            "status": "failed",
            "error_message": message,
        })
