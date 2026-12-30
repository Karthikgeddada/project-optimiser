import pytest

from app.ai.extraction.schemas import JobStructured, ResumeStructured


def test_skills_are_deduped_and_stripped():
    r = ResumeStructured(skills=[" Python ", "python", "Go"])
    assert r.skills == ["Python", "Go"]


def test_jd_years_are_sane():
    assert JobStructured(min_years_experience=99).min_years_experience == 30
    assert JobStructured(min_years_experience=-2).min_years_experience == 0
    assert JobStructured().min_years_experience is None


def test_openrouter_client_uses_env_model(monkeypatch):
    import app.ai.openrouter_client as orc
    monkeypatch.setenv("OPENROUTER_MODEL", "test/model-x")
    orc.get_settings.cache_clear()
    c = orc.OpenRouterClient()
    assert c.model == "test/model-x"
    orc.get_settings.cache_clear()


def test_json_parsing_handles_fenced_code():
    from app.ai.openrouter_client import _parse_json_object
    assert _parse_json_object('```json\n{"a": 1}\n```') == {"a": 1}


def test_persistent_invalid_json_raises_service_error(monkeypatch):
    from app.ai.openrouter_client import OpenRouterClient
    from app.core.exceptions import ExternalServiceError
    calls = {"n": 0}

    def fake_complete(self, messages, feedback, temperature):
        calls["n"] += 1
        return "definitely not json"

    monkeypatch.setattr(OpenRouterClient, "_complete", fake_complete)
    with pytest.raises(ExternalServiceError):
        OpenRouterClient().chat_json("sys", "user", JobStructured)
    assert calls["n"] == 2  # first attempt + one schema-aware retry


def test_openrouter_retries_transient_failures(monkeypatch):
    from app.ai.openrouter_client import OpenRouterClient
    from app.core.exceptions import RetryableExternalServiceError
    calls = {"n": 0}

    def fake_complete(self, messages, feedback, temperature):
        calls["n"] += 1
        if calls["n"] < 3:
            raise RetryableExternalServiceError("The AI service is rate limited.")
        return '{"job_title": "Engineer", "company": "Test", "role_summary": "Build software", "required_skills": [], "preferred_skills": [], "min_years_experience": 2, "education_requirements": [], "responsibilities": [], "qualifications": []}'

    monkeypatch.setattr(OpenRouterClient, "_complete", fake_complete)
    result = OpenRouterClient().chat_json("sys", "user", JobStructured, max_attempts=1)
    assert calls["n"] == 3
    assert result.job_title == "Engineer"


def test_openrouter_does_not_retry_permanent_errors(monkeypatch):
    from app.ai.openrouter_client import OpenRouterClient
    from app.core.exceptions import ExternalServiceError
    calls = {"n": 0}

    def fake_complete(self, messages, feedback, temperature):
        calls["n"] += 1
        raise ExternalServiceError("Invalid API key")

    monkeypatch.setattr(OpenRouterClient, "_complete", fake_complete)
    with pytest.raises(ExternalServiceError):
        OpenRouterClient().chat_json("sys", "user", JobStructured, max_attempts=1)
    assert calls["n"] == 1
