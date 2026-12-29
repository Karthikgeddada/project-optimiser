from __future__ import annotations

from typing import Any

from app.core.supabase import SupabaseGateway

TABLE = "analyses"
REPORTS = "analysis_reports"


class AnalysisRepository:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.gateway = gateway

    def insert(self, row: dict[str, Any]) -> dict[str, Any]:
        return self.gateway.insert(TABLE, row)

    def get(self, *, user_id: str, analysis_id: str) -> dict[str, Any] | None:
        rows, _ = self.gateway.select(TABLE, eq={"id": analysis_id, "user_id": user_id}, limit=1)
        return rows[0] if rows else None

    def list(
        self,
        *,
        user_id: str,
        status: str | None = None,
        limit: int | None = None,
        offset: int | None = None,
        count: bool = False,
    ) -> tuple[list[dict[str, Any]], int | None]:
        eq = {"user_id": user_id}
        if status:
            eq["status"] = status
        return self.gateway.select(
            TABLE, eq=eq, order="created_at", limit=limit, offset=offset, count=count
        )

    def list_for_job(self, *, user_id: str, job_id: str) -> list[dict[str, Any]]:
        rows, _ = self.gateway.select(
            TABLE, eq={"user_id": user_id, "job_id": job_id}, order="created_at"
        )
        return rows

    def update(self, *, analysis_id: str, user_id: str | None = None, row: dict[str, Any]) -> list[dict[str, Any]]:
        eq = {"id": analysis_id}
        if user_id:
            eq["user_id"] = user_id
        return self.gateway.update(TABLE, eq=eq, row=row)

    # ---------- reports ----------

    def upsert_report(self, *, analysis_id: str, user_id: str, report: dict[str, Any]) -> dict[str, Any]:
        rows, _ = self.gateway.select(REPORTS, eq={"analysis_id": analysis_id}, limit=1)
        if rows:
            return self.gateway.update(REPORTS, eq={"analysis_id": analysis_id}, row={"report": report})[0]
        return self.gateway.insert(REPORTS, {
            "analysis_id": analysis_id, "user_id": user_id, "report": report,
        })

    def get_report(self, *, analysis_id: str) -> dict[str, Any] | None:
        rows, _ = self.gateway.select(REPORTS, eq={"analysis_id": analysis_id}, limit=1)
        return rows[0]["report"] if rows else None
