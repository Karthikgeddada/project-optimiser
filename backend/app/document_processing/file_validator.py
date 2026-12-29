"""Upload validation: extension AND magic bytes, size limits, safe names."""

import os
import re

from app.core.config import get_settings
from app.core.exceptions import UploadError

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
PDF_MAGIC = b"%PDF-"
DOCX_MAGIC = b"PK\x03\x04"
_SAFE_NAME = re.compile(r"[^A-Za-z0-9._() -]")
_MAX_NAME_LEN = 180


def sniff_kind(data: bytes) -> str | None:
    """Detect the real document type from magic bytes."""
    if data.startswith(PDF_MAGIC):
        return "pdf"
    if data.startswith(DOCX_MAGIC):
        return "docx"
    return None


def safe_display_name(filename: str) -> str:
    name = os.path.basename(filename or "document").strip()
    name = _SAFE_NAME.sub("_", name)
    return name[:_MAX_NAME_LEN] or "document"


def validate_upload(filename: str, data: bytes) -> str:
    """Return 'pdf' or 'docx'; raise UploadError for anything unsafe or unsupported."""
    ext = os.path.splitext(filename or "")[1].lower()
    if not ext or ext not in ALLOWED_EXTENSIONS:
        raise UploadError("Unsupported file type. Please upload a PDF or DOCX document.")
    if not filename or not os.path.basename(filename).strip():
        raise UploadError("The uploaded file has an empty name.")
    if not data:
        raise UploadError("The uploaded file is empty.")
    if len(data) > get_settings().max_upload_size_bytes:
        limit = get_settings().max_upload_size_mb
        raise UploadError(f"File exceeds the {limit} MB upload limit.")
    kind = sniff_kind(data)
    if kind is None or kind != ext.lstrip("."):
        raise UploadError("The file content does not match its extension. Upload rejected.")
    return kind
