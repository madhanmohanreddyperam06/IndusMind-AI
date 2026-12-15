"""Read real files through the document API and verify persisted results."""
import io
from unittest.mock import patch
from pathlib import Path

from docx import Document
from openpyxl import Workbook
from PIL import Image
from app.tests.test_workflows import client, login, PREFIX
from app.config.settings import settings
from app.modules.document.storage import MinIOStorageProvider
import pytest


def pdf():
    stream = b"BT /F1 14 Tf 25 145 Td (Pump inspection) Tj ET"
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n%s\nendstream" % (len(stream), stream),
    ]
    body = b"%PDF-1.4\n"
    refs = [b"0000000000 65535 f "]
    for i, obj in enumerate(objects, 1):
        refs.append(b"%010d 00000 n " % len(body))
        body += b"%d 0 obj\n%s\nendobj\n" % (i, obj)
    return body + b"xref\n0 6\n" + b"\n".join(refs) + b"\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF" % len(body)


def examples():
    word = Document()
    word.add_heading("Inspection", 1)
    word.add_paragraph("Pump inspection")
    contents = io.BytesIO()
    word.save(contents)
    yield "report.docx", contents.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    book = Workbook()
    book.active.append(["Name", "Status"])
    book.active.append(["Pump", "Inspected"])
    contents = io.BytesIO()
    book.save(contents)
    yield "report.xlsx", contents.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    yield "report.csv", b"Name,Status\nPump,Inspected\n", "text/csv"
    yield "report.pdf", pdf(), "application/pdf"
    image = io.BytesIO()
    Image.new("RGB", (32, 32), "white").save(image, "PNG")
    yield "scan.png", image.getvalue(), "image/png"


def test_formats_and_bulk_processing(client):
    login(client)
    files = list(examples())
    upload = client.post(PREFIX + "/documents/upload/multiple", files=[("files", item) for item in files])
    assert upload.is_success, upload.text
    with patch("pytesseract.image_to_string", return_value="Pump scan") as ocr:
        bulk = client.post(PREFIX + "/document-processing/process-all", json={})
        assert bulk.is_success and bulk.json()["completed"] == len(files), bulk.text
        ocr.assert_called_once()
        for row in upload.json():
            doc = row["document"]
            response = client.get(PREFIX + "/document-processing/result/" + doc["id"])
            assert response.is_success and "Pump" in response.json()["normalized_text"], response.text
            retry = client.post(PREFIX + "/document-processing/process/" + doc["id"], json={"force_reprocess": True})
            assert retry.is_success and retry.json()["processing_stage"] == "COMPLETED", retry.text


def test_settings_and_account_creation(client, monkeypatch):
    login(client)
    monkeypatch.setattr(settings, "allow_registration", False)
    new = {"email": "colleague@example.com", "full_name": "New colleague", "password": "Initial-Password"}
    assert client.post(PREFIX + "/auth/register", json=new).status_code == 403
    assert client.post(PREFIX + "/users", json=new).status_code == 201
    assert client.get(PREFIX + "/workspace/health").json()["healthy"]
    values = {"llm_provider": "ollama", "temperature": 0.2, "default_chunk_size": 200, "default_chunk_overlap": 25}
    for key in values:
        monkeypatch.setattr(settings, key, getattr(settings, key))
    monkeypatch.setattr(settings, "ollama_url", "http://localhost:11434")
    response = client.patch(PREFIX + "/workspace/preferences", json=values)
    assert response.is_success, response.text
    config = client.get(PREFIX + "/rag/config").json()
    assert all(config[k] == v for k, v in values.items())
    values["default_chunk_overlap"] = 200
    assert client.patch(PREFIX + "/workspace/preferences", json=values).status_code == 422


@pytest.mark.asyncio
async def test_object_storage(monkeypatch):
    from app.modules.document.storage import local_document
    monkeypatch.setattr(settings, "storage_backend", "minio")
    with patch("minio.Minio") as factory:
        client = factory.return_value
        client.bucket_exists.return_value = False
        client.get_object.return_value.read.return_value = b"hello"
        client.fget_object.side_effect = lambda bucket, key, dest: Path(dest).write_bytes(b"hello")
        storage = MinIOStorageProvider("test", "test", "secret", "library")
        key = await storage.save("docs/sample.txt", b"hello")
        client.make_bucket.assert_called_once_with("library")
        assert await storage.download(key) == b"hello"
        client.get_object.return_value.release_conn.assert_called_once()
        async with local_document(key) as path:
            assert Path(path).read_text() == "hello"
        assert not Path(path).exists()
        assert await storage.delete(key)
