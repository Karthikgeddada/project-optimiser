from app.ai.validation.report_validator import validate_and_clean_report


RESUME = "Built REST APIs with FastAPI and PostgreSQL for three years. Led a team of four engineers."


def test_evidence_must_trace_to_resume():
    report = {"evidence": [
        {"claim": "Built REST APIs with FastAPI and PostgreSQL", "source": "resume"},
        {"claim": "Won the company chess championship in 2019", "source": "resume"},
    ]}
    out = validate_and_clean_report(report, RESUME)
    claims = [e["claim"] for e in out["evidence"]]
    assert any("FastAPI" in c for c in claims)
    assert all("chess" not in c for c in claims)


def test_lacks_language_is_neutralised():
    report = {"summary": "The candidate lacks Kubernetes skill and cannot deploy services."}
    out = validate_and_clean_report(report, RESUME)
    assert "lacks" not in out["summary"] and "cannot" not in out["summary"]


def test_invalid_skill_status_is_normalised():
    report = {"skills": [{"skill": "Go", "status": "maybe", "evidence": "x"},
                         {"skill": "Rust", "status": "not_demonstrated", "evidence": "phantom"}]}
    out = validate_and_clean_report(report, RESUME)
    assert out["skills"][0]["status"] == "not_demonstrated"
    assert out["skills"][0]["evidence"] is None
