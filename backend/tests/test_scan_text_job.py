"""Full scan over a job created from PASTED TEXT (plain-text .txt storage).

Regression: the worker used to sniff unrecognised bytes as 'pdf', so a
pasted-text job description crashed extraction with "The PDF file could
not be opened. It may be corrupt." even though the resume was fine.
"""

from tests.test_jobs_text import JD_TEXT


def _seed_text_resume(client):
    """Insert a resume whose stored document is plain text (no real PDF needed)."""
    db = client.app.state.fake_db
    user_id = "11111111-1111-1111-1111-111111111111"
    path = f"resumes/{user_id}/cv.txt"
    resume_id = "res_text_0001"
    db.objects[path] = (
        "Karthik Geddada\nBackend engineer with 4 years of Python, FastAPI "
        "and PostgreSQL experience; built REST APIs and data pipelines."
    ).encode("utf-8")
    db.tables.setdefault("resumes", []).append({
        "id": resume_id,
        "user_id": user_id,
        "candidate_name": None,
        "original_filename": "cv.txt",
        "storage_path": path,
        "extracted_text": "Karthik Geddada, backend engineer, Python/FastAPI/PostgreSQL.",
        "structured_data": {},
        "created_at": "2026-01-01T00:00:00+00:00",
        "updated_at": "2026-01-01T00:00:00+00:00",
    })
    return resume_id


def test_scan_completes_for_pasted_text_job(client):
    job = client.post("/api/v1/jobs/text", json={"text": JD_TEXT}).json()
    resume_id = _seed_text_resume(client)

    started = client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume_id]})
    assert started.status_code == 202, started.text
    analysis_id = started.json()["analyses"][0]["id"]

    # TestClient runs background tasks inline, so the pipeline has finished.
    row = next(r for r in client.app.state.fake_db.tables["analyses"]
               if r["id"] == analysis_id)
    assert row["status"] == "completed", row.get("error_message")
    report = next(r for r in client.app.state.fake_db.tables["analysis_reports"]
                  if r["analysis_id"] == analysis_id)
    assert report["report"]


def test_scan_completes_when_stored_documents_unreadable(client):
    """Regression: storage/parse problems at scan time must not fail the
    analysis - the text captured at upload is the fallback source."""
    job = client.post("/api/v1/jobs/text", json={"text": JD_TEXT}).json()
    resume_id = _seed_text_resume(client)
    db = client.app.state.fake_db
    # Corrupt BOTH stored objects: garbage bytes that no parser can open.
    db.objects = {k: b"\x00garbage-not-a-document" for k in db.objects}

    started = client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume_id]})
    assert started.status_code == 202, started.text
    analysis_id = started.json()["analyses"][0]["id"]

    row = next(r for r in db.tables["analyses"] if r["id"] == analysis_id)
    assert row["status"] == "completed", row.get("error_message")
    report = next(r for r in db.tables["analysis_reports"] if r["analysis_id"] == analysis_id)
    assert report["report"]


def test_scan_fails_gracefully_without_any_text(client):
    """When neither the stored object nor the saved text exists, the analysis
    fails with a presentable message instead of crashing."""
    job = client.post("/api/v1/jobs/text", json={"text": JD_TEXT}).json()
    resume_id = _seed_text_resume(client)
    db = client.app.state.fake_db
    db.objects.clear()
    next(r for r in db.tables["resumes"] if r["id"] == resume_id)["extracted_text"] = ""
    next(r for r in db.tables["job_descriptions"] if r["id"] == job["id"])["extracted_text"] = ""

    started = client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume_id]})
    assert started.status_code == 202
    analysis_id = started.json()["analyses"][0]["id"]

    row = next(r for r in db.tables["analyses"] if r["id"] == analysis_id)
    assert row["status"] == "failed"
    assert "re-upload" in row.get("error_message", "").lower()
