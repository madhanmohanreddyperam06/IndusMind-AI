"""Regression tests for MIME validation, DOCX parsing, BM25 retrieval, RAG metadata, and Render readiness."""

import io
import zipfile

import docx
from fastapi.testclient import TestClient
import pytest

import main as app_main
from app.config.database import SessionLocal, init_db, normalize_database_url
from app.config.settings import settings
from app.models.preferences import Preferences
from app.models.user import User
from app.modules.document.validators import FileValidator
from app.modules.document_processing.processors.docx_parser import DOCXParser
from app.modules.hybrid_retrieval.keyword_retriever import BM25Retriever
from app.modules.rag_engine.llm.provider_factory import ProviderFactory
from app.modules.rag_engine.schemas import GenerationRequest
from app.modules.rag_engine.service import RAGService


def _build_docx_bytes(*, heading: str | None = None, rows: list[list[str]] | None = None) -> bytes:
    document = docx.Document()
    if heading:
        document.add_heading(heading, level=1)
    if rows:
        table = document.add_table(rows=len(rows), cols=len(rows[0]))
        for r_idx, row in enumerate(rows):
            for c_idx, val in enumerate(row):
                table.rows[r_idx].cells[c_idx].text = val
    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


def test_validator_normalizes_mime_params_and_aliases_while_blocking_executables():
    FileValidator.validate_mime_type("text/plain; charset=utf-8", "txt")
    FileValidator.validate_mime_type("application/octet-stream", "pdf")
    FileValidator.validate_mime_type("application/csv", "csv")

    with pytest.raises(Exception):
        FileValidator.validate_mime_type("application/javascript", "txt")

    with pytest.raises(Exception):
        FileValidator.validate_magic_bytes(b"MZbinary", "txt")


def test_docx_parser_extracts_headings_and_tables_into_normalized_text(tmp_path):
    docx_file = tmp_path / "equipment_schedule.docx"
    docx_file.write_bytes(
        _build_docx_bytes(
            heading="Centrifugal Pump P-101 Maintenance Schedule",
            rows=[
                ["Equipment", "Task", "Interval"],
                ["P-101", "Inspect mechanical seal", "Quarterly"],
            ],
        )
    )

    parsed = DOCXParser(str(docx_file), document_id="doc-1").parse()
    assert parsed.statistics.sections == 1
    assert parsed.statistics.tables == 1
    assert parsed.statistics.words > 0
    assert "Centrifugal Pump P-101" in parsed.normalized_text
    assert "Inspect mechanical seal" in parsed.normalized_text
    assert "Inspect mechanical seal" in parsed.raw_text


def test_bm25_retriever_keeps_common_terms_in_small_corpus():
    retriever = BM25Retriever()
    retriever.build_index([
        {
            "document_id": "doc-1",
            "text_content": "Pump P-101 mechanical seal inspection every quarterly shift.",
        },
        {
            "document_id": "doc-2",
            "text_content": "Pump P-102 bearing lubrication and alignment log.",
        },
        {
            "document_id": "doc-3",
            "text_content": "Pump safety relief valve calibration standard ISO-4126.",
        },
    ])

    results = retriever._bm25_search("pump", top_k=5, score_threshold=0.30, filters=None)
    assert len(results) == 3
    assert all(item["score"] >= 0.30 for item in results)


def test_preferences_apply_clears_provider_cache():
    ProviderFactory._providers["dummy"] = object()  # type: ignore[assignment]
    original = (
        settings.llm_provider,
        settings.temperature,
        settings.default_chunk_size,
        settings.default_chunk_overlap,
    )
    try:
        prefs = Preferences(
            llm_provider="gemini",
            temperature=0.25,
            default_chunk_size=400,
            default_chunk_overlap=50,
        )
        prefs.apply()
        assert ProviderFactory._providers == {}
        assert settings.llm_provider == "gemini"
        assert settings.temperature == 0.25
        assert settings.default_chunk_size == 400
        assert settings.default_chunk_overlap == 50
    finally:
        settings.llm_provider, settings.temperature, settings.default_chunk_size, settings.default_chunk_overlap = original
        ProviderFactory.clear_cache()


@pytest.mark.asyncio
async def test_rag_health_and_non_streaming_metadata_persistence():
    init_db()
    db = SessionLocal()
    original_provider = settings.llm_provider
    try:
        user = db.query(User).filter(User.email == "ragmeta@example.com").first()
        if not user:
            user = User(
                email="ragmeta@example.com",
                full_name="RAG Tester",
                hashed_password="x",
                is_active=True,
                is_superuser=False,
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        service = RAGService(db, user.id)
        conversation = service.create_conversation(user_id=user.id, title="Pump chat")

        settings.llm_provider = "mock"
        ProviderFactory.clear_cache()

        health = await service.health_check()
        assert health.status == "healthy"
        assert health.providers.get("mock") is True

        req = GenerationRequest(
            question="What seal does P-101 use?",
            conversation_id=conversation.conversation_id,
            context_package={
                "question": "What seal does P-101 use?",
                "retrieved_chunks": [
                    {
                        "chunk_id": "chunk-1",
                        "document_id": "doc-1",
                        "title": "Pump Spec",
                        "text": "Centrifugal Pump P-101 uses a double mechanical seal (SiC/SiC).",
                        "score": 0.92,
                        "page_number": 1,
                    }
                ],
            },
        )
        resp = await service.generate_answer(req)
        assert resp.answer
        msgs = service.repository.get_conversation_messages(conversation.conversation_id)
        assistant_msgs = [m for m in msgs if m.role == "assistant"]
        assert len(assistant_msgs) == 1
        assert assistant_msgs[0].extra_metadata is not None
        assert "confidence" in assistant_msgs[0].extra_metadata
        assert assistant_msgs[0].extra_metadata.get("provider") == resp.statistics.provider
        assert assistant_msgs[0].extra_metadata.get("provider") == "MockProvider"
    finally:
        settings.llm_provider = original_provider
        ProviderFactory.clear_cache()
        db.close()


def test_is_valid_zip_docx_magic_bytes():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("word/document.xml", "<w:document/>")
    FileValidator.validate_magic_bytes(buf.getvalue(), "docx")


def test_normalize_database_url_converts_postgres_schemes():
    assert normalize_database_url("postgres://u:p@db.example.com:5432/app?sslmode=require") == (
        "postgresql+psycopg://u:p@db.example.com:5432/app?sslmode=require"
    )
    assert normalize_database_url("postgresql://u:p@db.example.com:5432/app") == (
        "postgresql+psycopg://u:p@db.example.com:5432/app"
    )
    assert normalize_database_url("postgresql+psycopg2://u:p@db.example.com:5432/app") == (
        "postgresql+psycopg://u:p@db.example.com:5432/app"
    )
    assert normalize_database_url("sqlite:///./indusmind.db") == "sqlite:///./indusmind.db"


def test_render_health_and_spa_fallback(tmp_path):
    ui_dir = tmp_path / "ui"
    assets_dir = ui_dir / "assets"
    assets_dir.mkdir(parents=True)
    (ui_dir / "index.html").write_text("<!doctype html><html><body>IndusMind SPA</body></html>", encoding="utf-8")
    (assets_dir / "app.js").write_text("console.log('ok');", encoding="utf-8")

    original_frontend_dir = settings.frontend_dir
    settings.frontend_dir = str(ui_dir)
    try:
        app = app_main.create_app()
        with TestClient(app) as client:
            health = client.get("/health")
            assert health.status_code == 200
            assert health.json()["status"] == "healthy"

            spa_root = client.get("/")
            assert spa_root.status_code == 200
            assert "IndusMind SPA" in spa_root.text

            spa_route = client.get("/ai-copilot")
            assert spa_route.status_code == 200
            assert "IndusMind SPA" in spa_route.text

            asset = client.get("/assets/app.js")
            assert asset.status_code == 200
            assert "console.log('ok')" in asset.text
    finally:
        settings.frontend_dir = original_frontend_dir
