from fastapi import APIRouter

router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> dict:
    """Liveness/readiness probe for Render."""
    return {"status": "ok", "service": "project-optimiser-api"}
