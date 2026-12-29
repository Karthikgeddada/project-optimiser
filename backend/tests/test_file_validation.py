import pytest

from app.core.exceptions import UploadError
from app.document_processing.file_validator import validate_upload


def test_rejects_wrong_extension():
    with pytest.raises(UploadError):
        validate_upload("notes.txt", b"%PDF-1.4 ...")


def test_rejects_content_mismatch():
    with pytest.raises(UploadError):
        validate_upload("doc.pdf", b"just some text, not a pdf")


def test_rejects_empty():
    with pytest.raises(UploadError):
        validate_upload("doc.pdf", b"")


def test_accepts_valid_pdf():
    assert validate_upload("doc.pdf", b"%PDF-1.4 rest") == "pdf"


def test_accepts_valid_docx():
    assert validate_upload("cv.docx", b"PK\x03\x04rest") == "docx"
