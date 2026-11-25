"""Unit tests for Document Management fixes: Magic-byte validation and deletion cleanup."""
import pytest
from app.modules.document.validators import FileValidator
from app.modules.document.exceptions import InvalidFileTypeException


def test_magic_byte_validation_valid_pdf():
    """Test that a valid PDF with %PDF- magic bytes passes validation."""
    content = b"%PDF-1.5\n%Header test content"
    filename, ext, checksum = FileValidator.validate_file("invoice.pdf", content, "application/pdf")
    assert filename == "invoice.pdf"
    assert ext == "pdf"
    assert len(checksum) == 64


def test_magic_byte_validation_disguised_exe():
    """Test that a renamed executable (MZ bytes) is blocked even with .pdf extension."""
    content = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff"
    with pytest.raises(InvalidFileTypeException) as exc_info:
        FileValidator.validate_file("malicious.pdf", content, "application/pdf")
    assert "prohibited" in str(exc_info.value).lower() or "signature" in str(exc_info.value).lower()


def test_magic_byte_validation_signature_mismatch():
    """Test that plain text content renamed to .png is rejected due to missing PNG header."""
    content = b"This is just plain text, not a PNG image."
    with pytest.raises(InvalidFileTypeException) as exc_info:
        FileValidator.validate_file("fake_image.png", content, "image/png")
    assert "signature" in str(exc_info.value).lower()


def test_magic_byte_validation_valid_png():
    """Test that valid PNG magic bytes pass validation."""
    content = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
    filename, ext, checksum = FileValidator.validate_file("photo.png", content, "image/png")
    assert ext == "png"


def test_magic_byte_validation_valid_docx():
    """Test that valid DOCX (ZIP header PK\\x03\\x04) passes validation."""
    content = b"PK\x03\x04\x14\x00\x06\x00"
    filename, ext, checksum = FileValidator.validate_file("report.docx", content, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    assert ext == "docx"
