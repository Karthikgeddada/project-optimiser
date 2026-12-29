"""DOCX extraction preserving headings, paragraphs and tables."""

from __future__ import annotations

import io

from app.core.exceptions import DocumentExtractionError
from app.document_processing.text_cleaner import clean_text

from docx import Document


def extract_text_from_docx(data: bytes) -> str:
    try:
        document = Document(io.BytesIO(data))
    except Exception as exc:
        raise DocumentExtractionError("The DOCX file could not be opened. It may be corrupt.") from exc

    parts: list[str] = []
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if not text:
            continue
        if paragraph.style is not None and paragraph.style.name.startswith("Heading"):
            parts.append(f"# {text}")
        else:
            parts.append(text)
    for table in document.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells]
            if any(cells):
                parts.append(" | ".join(cells))

    text = clean_text("\n".join(parts))
    if not text:
        raise DocumentExtractionError("The DOCX file contains no readable text.")
    return text
