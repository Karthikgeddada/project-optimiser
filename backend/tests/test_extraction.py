import pytest

from app.core.exceptions import DocumentExtractionError
from app.document_processing.docx_extractor import extract_text_from_docx
from app.document_processing.pdf_extractor import extract_text_from_pdf
from app.document_processing.text_cleaner import clean_text


def _pdf(text):
    import pymupdf
    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), text)
    return doc.tobytes()


def test_pdf_text_extraction():
    text = extract_text_from_pdf(_pdf("Senior Python engineer with SQL experience."))
    assert "Senior Python engineer" in text


def test_corrupt_pdf_raises():
    with pytest.raises(DocumentExtractionError):
        extract_text_from_pdf(b"not a pdf at all")


def test_empty_pdf_raises():
    import pymupdf
    doc = pymupdf.open()
    doc.new_page()
    with pytest.raises(DocumentExtractionError):
        extract_text_from_pdf(doc.tobytes())


def test_docx_extraction_preserves_structure():
    import io
    from docx import Document
    buf = io.BytesIO()
    d = Document()
    d.add_heading("Experience", level=1)
    d.add_paragraph("Built data pipelines with Python and Airflow.")
    t = d.add_table(rows=1, cols=2)
    t.rows[0].cells[0].text = "Company"
    t.rows[0].cells[1].text = "Acme"
    d.save(buf)
    text = extract_text_from_docx(buf.getvalue())
    assert "# Experience" in text
    assert "Airflow" in text
    assert "Acme" in text


def test_corrupt_docx_raises():
    with pytest.raises(DocumentExtractionError):
        extract_text_from_docx(b"PK\x03\x04garbage")


def test_clean_text_preserves_skills_and_dates():
    raw = "Skills:   TensorFlow,  NLP\nMar 2021 - present  •  Backend Engineer"
    out = clean_text(raw)
    assert "TensorFlow" in out and "NLP" in out and "Mar 2021" in out
    assert "   " not in out
