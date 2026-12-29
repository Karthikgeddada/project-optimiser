"""Thin, consistent data-access gateway over Supabase (PostgREST + Storage).

The backend uses the service-role key and therefore MUST scope every query
by the authenticated user's id. RLS stays enabled as defense-in-depth.
Implemented directly over the Supabase REST APIs with httpx so the data
layer has one small surface that is easy to mock in tests.
"""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings


class SupabaseGateway:
    def __init__(self) -> None:
        settings = get_settings()
        self.base_url = settings.supabase_url.rstrip("/")
        self.service_key = settings.supabase_service_role_key
        self.bucket = settings.storage_bucket
        self._client = httpx.Client(timeout=30.0)

    # ---------- Database (PostgREST) ----------

    def _rest_headers(self, extra: dict[str, str] | None = None) -> dict[str, str]:
        headers = {
            "apikey": self.service_key,
            "Authorization": f"Bearer {self.service_key}",
            "Content-Type": "application/json",
        }
        if extra:
            headers.update(extra)
        return headers

    def insert(self, table: str, row: dict[str, Any]) -> dict[str, Any]:
        resp = self._client.post(
            f"{self.base_url}/rest/v1/{table}",
            json=row,
            headers=self._rest_headers({"Prefer": "return=representation"}),
        )
        resp.raise_for_status()
        return resp.json()[0]

    def select(
        self,
        table: str,
        *,
        columns: str = "*",
        eq: dict[str, str] | None = None,
        in_: dict[str, list[str]] | None = None,
        order: str | None = None,
        ascending: bool = False,
        limit: int | None = None,
        offset: int | None = None,
        count: bool = False,
    ) -> tuple[list[dict[str, Any]], int | None]:
        params: dict[str, Any] = {"select": columns}
        if eq:
            for k, v in eq.items():
                params[k] = f"eq.{v}"
        if in_:
            for k, values in in_.items():
                params[k] = f"in.({','.join(values)})"
        if order:
            params["order"] = f"{order}.{'asc' if ascending else 'desc'}.nullslast"
        if limit is not None:
            params["limit"] = limit
        if offset is not None:
            params["offset"] = offset
        headers = self._rest_headers()
        if count:
            headers["Prefer"] = "count=exact"
        resp = self._client.get(
            f"{self.base_url}/rest/v1/{table}", params=params, headers=headers
        )
        resp.raise_for_status()
        total = None
        if count:
            cr = resp.headers.get("content-range")
            if cr and "/" in cr:
                raw = cr.split("/")[-1]
                total = None if raw == "*" else int(raw)
        return resp.json(), total

    def update(self, table: str, *, eq: dict[str, str], row: dict[str, Any]) -> list[dict[str, Any]]:
        params = {k: f"eq.{v}" for k, v in eq.items()}
        resp = self._client.patch(
            f"{self.base_url}/rest/v1/{table}",
            params=params,
            json=row,
            headers=self._rest_headers({"Prefer": "return=representation"}),
        )
        resp.raise_for_status()
        return resp.json()

    def delete(self, table: str, *, eq: dict[str, str]) -> None:
        params = {k: f"eq.{v}" for k, v in eq.items()}
        resp = self._client.delete(
            f"{self.base_url}/rest/v1/{table}", params=params, headers=self._rest_headers()
        )
        resp.raise_for_status()

    # ---------- Storage ----------

    def upload_object(self, path: str, data: bytes, content_type: str) -> None:
        resp = self._client.post(
            f"{self.base_url}/storage/v1/object/{self.bucket}/{path}",
            content=data,
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": content_type,
                "x-upsert": "true",
            },
        )
        resp.raise_for_status()

    def download_object(self, path: str) -> bytes:
        resp = self._client.get(
            f"{self.base_url}/storage/v1/object/{self.bucket}/{path}",
            headers={"apikey": self.service_key, "Authorization": f"Bearer {self.service_key}"},
        )
        resp.raise_for_status()
        return resp.content

    def delete_object(self, path: str) -> None:
        resp = self._client.delete(
            f"{self.base_url}/storage/v1/object/{self.bucket}/{path}",
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": "application/json",
            },
            json={"prefixes": [path]},
        )
        resp.raise_for_status()

    def close(self) -> None:
        self._client.close()


_gateway: SupabaseGateway | None = None


def get_supabase_gateway() -> SupabaseGateway:
    global _gateway
    if _gateway is None:
        _gateway = SupabaseGateway()
    return _gateway
