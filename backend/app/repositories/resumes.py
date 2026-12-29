from __future__ import annotations

from typing import Any

from app.core.supabase import SupabaseGateway

TABLE = "resumes"


class ResumeRepository:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.gateway = gateway

    def insert(self, row: dict[str, Any]) -> dict[str, Any]:
        return self.gateway.insert(TABLE, row)

    def get(self, *, user_id: str, resume_id: str) -> dict[str, Any] | None:
        rows, _ = self.gateway.select(TABLE, eq={"id": resume_id, "user_id": user_id}, limit=1)
        return rows[0] if rows else None

    def list(self, *, user_id: str, resume_ids: list[str] | None = None) -> list[dict[str, Any]]:
        eq = {"user_id": user_id}
        in_ = {"id": resume_ids} if resume_ids else None
        rows, _ = self.gateway.select(TABLE, eq=eq, in_=in_)
        rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
        return rows

    def update(self, *, user_id: str, resume_id: str, row: dict[str, Any]) -> list[dict[str, Any]]:
        return self.gateway.update(TABLE, eq={"id": resume_id, "user_id": user_id}, row=row)

    def delete(self, *, user_id: str, resume_id: str) -> None:
        self.gateway.delete(TABLE, eq={"id": resume_id, "user_id": user_id})
