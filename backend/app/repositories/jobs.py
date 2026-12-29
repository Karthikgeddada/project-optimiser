"""Data access for job_descriptions. Every query is scoped by user_id."""

from __future__ import annotations

from typing import Any

from app.core.supabase import SupabaseGateway

TABLE = "job_descriptions"


class JobRepository:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.gateway = gateway

    def insert(self, row: dict[str, Any]) -> dict[str, Any]:
        return self.gateway.insert(TABLE, row)

    def get(self, *, user_id: str, job_id: str) -> dict[str, Any] | None:
        rows, _ = self.gateway.select(TABLE, eq={"id": job_id, "user_id": user_id}, limit=1)
        return rows[0] if rows else None

    def list(self, *, user_id: str, status: str | None = None) -> list[dict[str, Any]]:
        eq = {"user_id": user_id}
        if status:
            eq["status"] = status
        rows, _ = self.gateway.select(TABLE, eq=eq)
        rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)
        return rows

    def update(self, *, user_id: str, job_id: str, row: dict[str, Any]) -> list[dict[str, Any]]:
        return self.gateway.update(TABLE, eq={"id": job_id, "user_id": user_id}, row=row)

    def delete(self, *, user_id: str, job_id: str) -> None:
        self.gateway.delete(TABLE, eq={"id": job_id, "user_id": user_id})
