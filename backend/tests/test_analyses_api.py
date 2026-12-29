import pymupdf


def _pdf(text):
    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), text)
    return doc.tobytes()


def _upload_job(client):
    resp = client.post("/api/v1/jobs/upload", files={"file": ("jd.pdf", _pdf(
        "Backend Engineer at TestCo. Required: Python, PostgreSQL, 3 years experience. "
        "Responsibilities: build REST APIs."), "application/pdf")})
    assert resp.status_code == 201, resp.text
    return resp.json()


def _upload_resume(client):
    resp = client.post("/api/v1/resumes/upload", files={"file": ("cv.pdf", _pdf(
        "Jane Doe, Backend Engineer. Skills: Python, PostgreSQL, FastAPI. "
        "Mar 2021 - present: Backend Engineer at Acme building REST APIs."),
        "application/pdf")})
    assert resp.status_code == 201, resp.text
    return resp.json()


def test_full_scan_workflow(client):
    job = _upload_job(client)
    resume = _upload_resume(client)
    resp = client.post("/api/v1/analyses",
                       json={"job_id": job["id"], "resume_ids": [resume["id"]]})
    assert resp.status_code == 202, resp.text
    aid = resp.json()["analyses"][0]["id"]

    # BackgroundTasks run inline in TestClient, so the analysis has completed.
    detail = client.get(f"/api/v1/analyses/{aid}").json()
    assert detail["status"] == "completed"
    assert detail["result"] is not None
    assert 0 <= detail["result"]["overallScore"] <= 100
    assert detail["result"]["isMockData"] is False
    assert detail["jobTitle"] == "Backend Engineer"
    assert detail["resumeFileName"] == "cv.pdf"
    assert detail["progress"]["percent"] == 100


def test_batch_analysis_creates_separate_records(client):
    job = _upload_job(client)
    r1 = _upload_resume(client)
    r2 = client.post("/api/v1/resumes/upload", files={"file": ("cv2.pdf", _pdf(
        "Bob Smith. Skills: Python, Flask. 2018 - present: Engineer at Beta."),
        "application/pdf")}).json()
    resp = client.post("/api/v1/analyses",
                       json={"job_id": job["id"], "resume_ids": [r1["id"], r2["id"]]})
    assert resp.status_code == 202
    assert len(resp.json()["analyses"]) == 2


def test_analysis_requires_owned_resources(client):
    resp = client.post("/api/v1/analyses", json={"job_id": "nope", "resume_ids": ["nope"]})
    assert resp.status_code == 404


def test_history_pagination(client):
    job = _upload_job(client)
    resume = _upload_resume(client)
    client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume["id"]]})
    body = client.get("/api/v1/analyses", params={"page": 1, "pageSize": 10}).json()
    assert body["total"] >= 1 and len(body["items"]) >= 1


def test_comparison_endpoint(client):
    job = _upload_job(client)
    resume = _upload_resume(client)
    client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume["id"]]})
    rows = client.get(f"/api/v1/jobs/{job['id']}/comparison").json()
    assert len(rows) == 1
    for key in ("candidateId", "analysisId", "overallScore", "requiredSkillsCoverage",
                "preferredSkillsCoverage", "relevantExperience", "projectRelevance",
                "education", "missingEvidence", "strengths"):
        assert key in rows[0], key


def test_candidates_endpoint(client):
    job = _upload_job(client)
    resume = _upload_resume(client)
    client.post("/api/v1/analyses", json={"job_id": job["id"], "resume_ids": [resume["id"]]})
    rows = client.get("/api/v1/candidates").json()
    assert rows[0]["resumeFileName"] == "cv.pdf"
    assert rows[0]["analysisStatus"] == "completed"


def test_failed_processing_surfaces_error(client, monkeypatch):
    job = _upload_job(client)
    resume = _upload_resume(client)
    from app.workers.analysis_worker import AnalysisWorker

    def boom(self, **kwargs):
        raise RuntimeError("pipeline exploded")

    monkeypatch.setattr(AnalysisWorker, "run_pipeline", boom)
    body = client.post("/api/v1/analyses",
                       json={"job_id": job["id"], "resume_ids": [resume["id"]]}).json()
    detail = client.get(f"/api/v1/analyses/{body['analyses'][0]['id']}").json()
    assert detail["status"] == "failed"
    assert detail["errorMessage"]
