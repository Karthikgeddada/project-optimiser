"""Safe, user-scoped storage paths: {kind}/{user_id}/{uuid}.{ext}."""

import uuid


def build_document_path(kind: str, user_id: str, filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    return f"{kind}/{user_id}/{uuid.uuid4().hex}.{ext}"
