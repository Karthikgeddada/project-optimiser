"""Storage operations with user-scoped paths and ownership checks."""

from __future__ import annotations

from app.core.supabase import SupabaseGateway
from app.core.exceptions import ForbiddenError
from app.utils.storage_paths import build_document_path


class StorageService:
    def __init__(self, gateway: SupabaseGateway) -> None:
        self.gateway = gateway

    def store_document(self, *, kind: str, user_id: str, filename: str,
                       data: bytes, content_type: str) -> str:
        path = build_document_path(kind, user_id, filename)
        self.gateway.upload_object(path, data, content_type)
        return path

    def fetch_document(self, *, path: str, owner_id: str) -> bytes:
        """Ownership is embedded in the path: {kind}/{user_id}/..."""
        parts = path.split("/")
        if len(parts) < 2 or parts[1] != owner_id:
            raise ForbiddenError("You do not have access to this document.")
        return self.gateway.download_object(path)

    def delete_document(self, path: str) -> None:
        try:
            self.gateway.delete_object(path)
        except Exception:
            pass  # orphaned objects are cleaned up by storage lifecycle rules
