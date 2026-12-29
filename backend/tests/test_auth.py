import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.core.security import AuthenticationError


def test_missing_token_is_401():
    app = main_module.create_app()
    with TestClient(app) as c:
        resp = c.get("/api/v1/jobs")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "unauthenticated"


def test_invalid_token_is_401(monkeypatch):
    def boom(token):
        raise AuthenticationError("Invalid access token.")
    monkeypatch.setattr("app.core.security.verify_access_token", boom)
    app = main_module.create_app()
    with TestClient(app) as c:
        resp = c.get("/api/v1/jobs", headers={"Authorization": "Bearer bogus"})
    assert resp.status_code == 401


def test_identity_comes_from_verified_token(client):
    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == "11111111-1111-1111-1111-111111111111"
    assert body["email"] == "recruiter@example.com"


def test_expired_token_is_401():
    import jwt as pyjwt
    from app.core.security import verify_access_token
    token = pyjwt.encode({"sub": "x", "exp": 1}, "test-jwt-secret", algorithm="HS256")
    with pytest.raises(AuthenticationError):
        verify_access_token(token)
