"""POST /jobs/text: job descriptions created from pasted plain text."""

JD_TEXT = (
    "Senior Backend Engineer at TestCo\n\n"
    "We are building a data platform and need an experienced backend engineer.\n\n"
    "Responsibilities:\n"
    "- Design and maintain REST APIs in Python and FastAPI\n"
    "- Model data in PostgreSQL and tune query performance\n"
    "- Containerise services with Docker and support deployments\n\n"
    "Requirements:\n"
    "- 3+ years of backend engineering experience with Python\n"
    "- Strong SQL and relational database design skills\n"
    "- Experience shipping production services end to end\n"
)


def test_create_job_from_text(client):
    resp = client.post("/api/v1/jobs/text", json={"text": JD_TEXT})
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["title"] == "Backend Engineer"  # from the mocked AI structuring
    assert body["fileName"] == "pasted-job-description.txt"
    assert body["requiredSkills"] == ["Python", "PostgreSQL"]
    assert body["description"]  # AI role summary, not the raw pasted text


def test_create_job_from_text_stores_document(client):
    resp = client.post("/api/v1/jobs/text", json={"text": JD_TEXT})
    job_id = resp.json()["id"]
    db = client.app.state.fake_db
    rows = db.tables["job_descriptions"]
    row = next(r for r in rows if r["id"] == job_id)
    assert "Requirements" in row["extracted_text"]
    stored = db.objects[row["storage_path"]].decode("utf-8")
    assert "Senior Backend Engineer" in stored


def test_create_job_from_text_rejects_short_text(client):
    resp = client.post("/api/v1/jobs/text", json={"text": "Too short."})
    assert resp.status_code == 422  # schema min_length


def test_create_job_from_text_rejects_padding_only_text(client):
    # Long enough for the schema, but not real prose.
    resp = client.post("/api/v1/jobs/text", json={"text": "!!!! " * 40})
    assert resp.status_code == 400
    assert "too short" in resp.json()["error"]["message"].lower()


def test_create_job_from_text_survives_ai_failure(client):
    """Regression: when AI structuring fails the job must still be saved
    with the fallback title (previously a 500 AttributeError)."""

    def boom(*args, **kwargs):
        raise RuntimeError("openrouter down")

    client.app.state.fake_openrouter.chat_json = boom
    resp = client.post("/api/v1/jobs/text", json={"text": JD_TEXT})
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["title"] == "Pasted job description"
    assert body["requiredSkills"] == []
    assert body["description"]  # falls back to the raw pasted text
    db = client.app.state.fake_db
    row = next(r for r in db.tables["job_descriptions"] if r["id"] == body["id"])
    assert row["structured_data"]["extractionStatus"] == "unavailable"
