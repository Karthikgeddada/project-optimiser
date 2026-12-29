import pymupdf


def test_job_response_shape(client):
    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), "Backend Engineer at TestCo. Required: Python.")
    resp = client.post("/api/v1/jobs/upload",
                       files={"file": ("jd.pdf", doc.tobytes(), "application/pdf")})
    body = resp.json()
    for key in ("id", "title", "company", "fileName", "uploadedAt", "status",
                "description", "requiredSkills", "preferredSkills", "resumesAnalysed"):
        assert key in body, key
    assert body["fileName"] == "jd.pdf"
    assert body["title"] == "Backend Engineer"
