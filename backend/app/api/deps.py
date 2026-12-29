"""FastAPI dependency wiring (gateway, clients, services)."""

from __future__ import annotations

from functools import lru_cache

from app.ai.openrouter_client import OpenRouterClient
from app.core.supabase import SupabaseGateway
from app.services.analysis_service import AnalysisService
from app.services.candidate_service import CandidateService
from app.services.job_service import JobService
from app.services.resume_service import ResumeService
from app.services.storage_service import StorageService


@lru_cache
def _clients() -> tuple[SupabaseGateway, StorageService, OpenRouterClient]:
    gateway = SupabaseGateway()
    return gateway, StorageService(gateway), OpenRouterClient()


def get_storage_service() -> StorageService:
    return _clients()[1]


def get_openrouter() -> OpenRouterClient:
    return _clients()[2]


def get_job_service() -> JobService:
    gateway, storage, openrouter = _clients()
    return JobService(gateway, storage, openrouter)


def get_resume_service() -> ResumeService:
    gateway, storage, openrouter = _clients()
    return ResumeService(gateway, storage, openrouter)


def get_analysis_service() -> AnalysisService:
    return AnalysisService(_clients()[0])


def get_candidate_service() -> CandidateService:
    return CandidateService(_clients()[0])


def get_worker():
    from app.workers.analysis_worker import AnalysisWorker
    return AnalysisWorker(_clients()[0], _clients()[2])
