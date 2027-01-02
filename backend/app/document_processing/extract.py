"""Facade: extract text from an uploaded document without knowing its type."""

from __future__ import annotations

from app.core.exceptions import DocumentExtractionError
from app.document_processing.pdf_extractor import extract_text_from_pdf
from app.document_processing.text_cleaner import clean_text


def extract_document_text(data: bytes, kind: str) -> str:
    if kind == "text":
        # Plain-text documents (e.g. pasted job descriptions stored as .txt).
        return clean_text(data.decode("utf-8", errors="ignore"))
    if kind == "pdf":
        return extract_text_from_pdf(data)
    if kind == "docx":
        from app.document_processing.docx_extractor import extract_text_from_docx
        return extract_text_from_docx(data)
    raise DocumentExtractionError(f"Unsupported document type: {kind}")


def quick_extract_text(data: bytes, kind: str) -> str:
    """Never raises - used where a failure must not abort the request."""
    try:
        return extract_document_text(data, kind)
    except DocumentExtractionError:
        return clean_text(data.decode("utf-8", errors="ignore"))
