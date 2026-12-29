import pymupdf

from tests.conftest import USER_A, USER_B


def _pdf(text="Python developer building APIs."):
    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), text)
    return doc.tobytes()


def test_job_of_other_user_is_not_visible(client):
    db = client.app.state.fake_db
    db.insert("job_descriptions", {
        "id": "job_other",
        "user_id": USER_B,
        "title": "Secret role",
        "original_filename": "x.pdf",
        "storage_path": f"jobs/{USER_B}/x.pdf",
        "structured_data": {},
    })
    resp = client.get("/api/v1/jobs/job_other")
    assert resp.status_code == 404
    listing = client.get("/api/v1/jobs").json()
    assert all(j["id"] != "job_other" for j in listing)


def test_upload_is_scoped_to_authenticated_user(client):
    db = client.app.state.fake_db
    resp = client.post("/api/v1/resumes/upload",
                       files={"file": ("cv.pdf", _pdf(), "application/pdf")})
    assert resp.status_code == 201
    row = db.tables["resumes"][0]
    assert row["user_id"] == USER_A
    assert row["storage_path"].startswith("resumes/11111111")
