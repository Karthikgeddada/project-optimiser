"""Identity endpoint. Authentication itself is Supabase Auth (used from the frontend)."""

from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.auth import CurrentUser

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/me", response_model=CurrentUser)
def me(user: AuthenticatedUser = Depends(get_current_user)) -> CurrentUser:
    """The verified identity derived from the JWT - never from the client."""
    return CurrentUser(
        id=user.id,
        email=user.email,
        name=(user.claims.get("user_metadata") or {}).get("name"),
    )
