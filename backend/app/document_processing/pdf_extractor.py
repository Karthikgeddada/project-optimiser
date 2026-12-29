"""PDF text extraction with PyMuPDF and an OCR fallback for scanned documents."""

from __future__ import annotations

from app.core.exceptions import DocumentExtractionError
from app.document_processing.text_cleaner import clean_text, is_useful_text

try:
    import pymupdf as fitz  # PyMuPDF (current API)
except ImportError:  # pragma: no cover - older wheels
    import fitz

_MIN_TEXT_CHARS = 120


def extract_text_from_pdf(data: bytes) -> str:
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception as exc:
        raise DocumentExtractionError("The PDF file could not be opened. It may be corrupt.") from exc

    try:
        if doc.needs_pass:
            raise DocumentExtractionError(
                "This PDF is password protected. Remove the password and upload again."
            )
        pages = [page.get_text("text") for page in doc]
    except DocumentExtractionError:
        raise
    except Exception as exc:
        raise DocumentExtractionError("The PDF file could not be read.") from exc
    finally:
        doc.close()

    text = clean_text("\n".join(pages))
    if not is_useful_text(text, _MIN_TEXT_CHARS):
        text = _ocr_pdf(data)
    if not text:
        raise DocumentExtractionError(
            "No readable text could be extracted from this PDF. If it is a scan, "
            "the OCR fallback is unavailable on this server."
        )
    return text


def _ocr_pdf(data: bytes) -> str:
    """Best-effort OCR. Soft-fails (returns '') when tesseract is not installed."""
    try:
        import io

        import pytesseract
        from PIL import Image

        doc = fitz.open(stream=data, filetype="pdf")
        chunks: list[str] = []
        for page in doc:
            pix = page.get_pixmap(dpi=200)
            image = Image.open(io.BytesIO(pix.tobytes("png")))
            chunks.append(pytesseract.image_to_string(image))
        doc.close()
        return clean_text("\n".join(chunks))
    except Exception:
        return ""
