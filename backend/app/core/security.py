"""Supabase JWT verification.

Identity is ALWAYS derived from the verified access token - never from a
user id supplied by the client. Supports modern asymmetric keys (JWKS) and
legacy HS256 projects via SUPABASE_JWT_SECRET.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWK, PyJWKClient

from app.core.config import get_settings
from app.core.exceptions import AuthenticationError

bearer_scheme = HTTPBearer(auto_error=False)

_jwk_client: PyJWKClient | None = None


def _get_jwk_client() -> PyJWKClient:
    global _jwk_client
    if _jwk_client is None:
        url = f"{get_settings().supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
        _jwk_client = PyJWKClient(url, cache_keys=True, lifespan=3600)
    return _jwk_client


def verify_access_token(token: str) -> dict[str, Any]:
    """Verify signature, expiry and audience; return the claims."""
    settings = get_settings()
    try:
        unverified = jwt.decode(token, options={"verify_signature": False})
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Invalid access token.") from exc

    try:
        if settings.supabase_jwt_secret:
            claims = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=["HS256"],
                audience="authenticated",
                options={"verify_aud": "aud" in unverified},
            )
        else:
            signing_key: PyJWK | None = _get_jwk_client().get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256", "ES256", "PS256"],
                audience="authenticated",
                options={"verify_aud": "aud" in unverified},
            )
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationError("Access token has expired.") from exc
    except jwt.PyJWKClientError as exc:
        raise AuthenticationError("Unable to verify access token.") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Invalid access token.") from exc

    user_id = (claims.get("sub") or "").strip()
    if not user_id:
        raise AuthenticationError("Token does not identify a user.")
    return claims


@dataclass
class AuthenticatedUser:
    id: str
    email: str | None
    claims: dict[str, Any]


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Missing bearer token.")
    claims = verify_access_token(credentials.credentials)
    return AuthenticatedUser(id=claims["sub"], email=claims.get("email"), claims=claims)
