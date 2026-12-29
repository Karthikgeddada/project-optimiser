"""Shared fixtures: fake Supabase gateway, mocked OpenRouter, auth overrides."""

from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest

os.environ.setdefault("SUPABASE_URL", "https://test.supabase.co")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
os.environ.setdefault("SUPABASE_JWT_SECRET", "test-jwt-secret")
os.environ.setdefault("OPENROUTER_API_KEY", "test-openrouter-key")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

from fastapi.testclient import TestClient

import app.main as main_module
from app.core.supabase import SupabaseGateway

USER_A = "11111111-1111-1111-1111-111111111111"
USER_B = "22222222-2222-2222-2222-222222222222"


class FakeSupabase(SupabaseGateway):
    """In-memory stand-in for the PostgREST + Storage gateway."""

    def __init__(self):
        self.tables = {}
        self.objects = {}
        self._seq = 0

    def insert(self, table, row):
        self._seq += 1
        row = dict(row)
        row.setdefault("id", f"{table[:3]}_{self._seq:04d}")
        row.setdefault("created_at", "2026-01-01T00:00:00+00:00")
        row.setdefault("updated_at", row["created_at"])
        self.tables.setdefault(table, []).append(row)
        return row

    def select(self, table, *, columns="*", eq=None, in_=None, order=None,
               ascending=False, limit=None, offset=None, count=False):
        rows = [dict(r) for r in self.tables.get(table, [])]
        eq = eq or {}
        rows = [r for r in rows if all(str(r.get(k)) == str(v) for k, v in eq.items())]
        if in_:
            rows = [r for r in rows
                    if all(str(r.get(k)) in {str(v) for v in vs} for k, vs in in_.items())]
        if order:
            rows.sort(key=lambda r: str(r.get(order) or ""), reverse=not ascending)
        total = len(rows) if count else None
        start = offset or 0
        end = start + limit if limit is not None else None
        return rows[start:end], total

    def update(self, table, *, eq, row):
        out = []
        for r in self.tables.get(table, []):
            if all(str(r.get(k)) == str(v) for k, v in eq.items()):
                r.update(row)
                out.append(r)
        return out

    def delete(self, table, *, eq):
        rows = self.tables.get(table, [])
        self.tables[table] = [
            r for r in rows if not all(str(r.get(k)) == str(v) for k, v in eq.items())
        ]

    def upload_object(self, path, data, content_type):
        self.objects[path] = data

    def download_object(self, path):
        if path not in self.objects:
            raise RuntimeError(f"missing object {path}")
        return self.objects[path]

    def delete_object(self, path):
        self.objects.pop(path, None)


class FakeOpenRouter:
    """Programmable stand-in for the OpenRouter client."""

    def __init__(self):
        from app.ai.explanation.report_generator import ReportNarrative
        from app.ai.extraction.schemas import JobStructured, ResumeStructured
        self.resume_result = ResumeStructured(
            candidate_name="Jane Doe",
            skills=["Python", "PostgreSQL", "FastAPI"],
            experience=[{"job_title": "Backend Engineer", "company": "Acme",
                         "start_date": "Mar 2021", "end_date": "present",
                         "summary": "Building REST APIs with Python."}],
        )
        self.jd_result = JobStructured(
            job_title="Backend Engineer", company="TestCo",
            role_summary="Build REST APIs",
            required_skills=["Python", "PostgreSQL"], preferred_skills=["Docker"],
            min_years_experience=3,
            responsibilities=["Build and maintain REST APIs"],
        )
        self.narrative = ReportNarrative(
            summary="Solid demonstrated alignment with the role requirements.",
            strengths=["Demonstrated Python experience in production roles."],
            improvements=["Add measurable outcomes to recent projects."],
            recommendations=["Verify API design depth in a screening call."],
            relevant_experience_summary="Multiple years of backend engineering work.",
            project_alignment="Work aligns with API development responsibilities.",
            education_alignment="No specific education requirement stated.",
        )

    def chat_json(self, system_prompt, user_prompt, schema_model, **kwargs):
        name = schema_model.__name__
        if name == "ResumeStructured":
            return self.resume_result
        if name == "JobStructured":
            return self.jd_result
        if name == "ReportNarrative":
            return self.narrative
        raise AssertionError(f"unexpected schema {name}")


@pytest.fixture
def client():
    from app.api import deps
    from app.core.security import AuthenticatedUser
    import app.core.security as security
    from app.services.analysis_service import AnalysisService
    from app.services.candidate_service import CandidateService
    from app.services.job_service import JobService
    from app.services.resume_service import ResumeService
    from app.services.storage_service import StorageService
    from app.workers.analysis_worker import AnalysisWorker

    db = FakeSupabase()
    fake_or = FakeOpenRouter()
    user = AuthenticatedUser(id=USER_A, email="recruiter@example.com", claims={})

    app = main_module.create_app()
    app.dependency_overrides[deps.get_storage_service] = lambda: StorageService(db)
    app.dependency_overrides[deps.get_openrouter] = lambda: fake_or
    app.dependency_overrides[deps.get_job_service] = lambda: JobService(db, StorageService(db), fake_or)
    app.dependency_overrides[deps.get_resume_service] = lambda: ResumeService(db, StorageService(db), fake_or)
    app.dependency_overrides[deps.get_analysis_service] = lambda: AnalysisService(db)
    app.dependency_overrides[deps.get_candidate_service] = lambda: CandidateService(db)
    app.dependency_overrides[deps.get_worker] = lambda: AnalysisWorker(db, fake_or)
    app.dependency_overrides[security.get_current_user] = lambda: user

    with TestClient(app) as c:
        c.app.state.fake_db = db
        c.app.state.fake_openrouter = fake_or
        yield c
