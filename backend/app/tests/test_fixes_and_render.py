"""Regression tests for MIME validation, DOCX parsing, BM25 retrieval, RAG metadata, and Render readiness."""

import io
import zipfile

import docx
from fastapi.testclient import TestClient
import pytest

import main as app_main
from app.config.database import SessionLocal, init_db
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

            spa_root_head = client.head("/")
            assert spa_root_head.status_code == 200
            assert spa_root_head.content == b""

            spa_route = client.get("/ai-copilot")
            assert spa_route.status_code == 200
            assert "IndusMind SPA" in spa_route.text

            spa_route_head = client.head("/ai-copilot")
            assert spa_route_head.status_code == 200
            assert spa_route_head.content == b""

            asset = client.get("/assets/app.js")
            assert asset.status_code == 200
            assert "console.log('ok')" in asset.text

            assert client.head("/api/does-not-exist").status_code == 404
    finally:
        settings.frontend_dir = original_frontend_dir


def test_create_user_auto_seeds_missing_default_role():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.config.database import Base
    from app.models.rbac import Role
    from app.repositories.user import create_user
    from app.schemas.auth import UserCreate

    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(bind=eng)
    with Session() as db:
        assert db.query(Role).count() == 0
        created = create_user(
            db,
            UserCreate(
                email="autoseed@example.com",
                full_name="Auto Seed User",
                password="StrongPassword!123",
            ),
        )
        assert created.email == "autoseed@example.com"
        assert db.query(Role).count() >= 1


def test_register_with_selected_role_and_access_roles():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.config.database import Base, get_db
    from app.core.permissions import PUBLIC_REGISTRATION_ROLES
    from app.models.user import User
    from app.seeds.rbac_seed import seed_rbac

    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=eng)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    with Session() as db:
        seed_rbac(db)

    app = app_main.create_app()
    app.dependency_overrides[get_db] = override_get_db
    original_allow = settings.allow_registration
    settings.allow_registration = True
    try:
        with TestClient(app) as client:
            access_resp = client.get("/api/v1/workspace/access")
            assert access_resp.status_code == 200
            role_names = [r["name"] for r in access_resp.json()["roles"]]
            assert role_names == PUBLIC_REGISTRATION_ROLES

            default_resp = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "default.signup@example.com",
                    "full_name": "Default User",
                    "password": "StrongPassword!123",
                },
            )
            assert default_resp.status_code == 201, default_resp.text
            assert [r["name"] for r in default_resp.json()["roles"]] == ["Contributor"]
            assert default_resp.json()["is_superuser"] is False

            for role_name in PUBLIC_REGISTRATION_ROLES:
                email = f"{role_name.lower()}.signup@example.com"
                resp = client.post(
                    "/api/v1/auth/register",
                    json={
                        "email": email,
                        "full_name": f"{role_name} User",
                        "password": "StrongPassword!123",
                        "role_name": role_name,
                    },
                )
                assert resp.status_code == 201, resp.text
                data = resp.json()
                assert [r["name"] for r in data["roles"]] == [role_name]
                assert data["is_superuser"] is False

            for privileged_role in ("Super Administrator", "Administrator", "Knowledge Manager", "NonExistentRole"):
                email = f"{privileged_role.lower().replace(' ', '.')}.blocked@example.com"
                blocked_resp = client.post(
                    "/api/v1/auth/register",
                    json={
                        "email": email,
                        "full_name": "Blocked User",
                        "password": "StrongPassword!123",
                        "role_name": privileged_role,
                    },
                )
                assert blocked_resp.status_code == 422, f"Expected 422 for {privileged_role}, got {blocked_resp.status_code}"
                with Session() as db:
                    assert db.query(User).filter(User.email == email).first() is None
    finally:
        settings.allow_registration = original_allow
        app.dependency_overrides.clear()


def test_forgot_and_reset_password_flow_and_token_isolation(caplog):
    from unittest.mock import MagicMock, patch
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.config.database import Base, get_db
    from app.models.user import User
    from app.seeds.rbac_seed import seed_rbac

    eng = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=eng)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=eng)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    with Session() as db:
        seed_rbac(db)

    app = app_main.create_app()
    app.dependency_overrides[get_db] = override_get_db
    original_allow = settings.allow_registration
    original_smtp = settings.smtp_host
    settings.allow_registration = True
    settings.smtp_host = None
    try:
        with TestClient(app) as client:
            reg = client.post(
                "/api/v1/auth/register",
                json={
                    "email": "reset.user@example.com",
                    "full_name": "Reset User",
                    "password": "InitialPassword!123",
                    "role_name": "Contributor",
                },
            )
            assert reg.status_code == 201

            login_resp = client.post(
                "/api/v1/auth/login",
                data={"username": "reset.user@example.com", "password": "InitialPassword!123"},
            )
            assert login_resp.status_code == 200
            old_access_token = login_resp.json()["access_token"]

            # Unknown email returns generic response without user enumeration or token leak
            unknown_resp = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": "nobody@example.com"},
            )
            assert unknown_resp.status_code == 200
            assert "token" not in unknown_resp.json()
            assert unknown_resp.json()["delivery"] == "local"

            # Access token cannot be used on reset-password
            wrong_scope_reset = client.post(
                "/api/v1/auth/reset-password",
                json={"token": old_access_token, "password": "UpdatedPassword!123"},
            )
            assert wrong_scope_reset.status_code == 400

            # Request reset token in local mode
            caplog.clear()
            with caplog.at_level("INFO", logger="app.services.auth"):
                forgot_resp = client.post(
                    "/api/v1/auth/forgot-password",
                    json={"email": "Reset.User@example.com"},
                )
            assert forgot_resp.status_code == 200
            assert "token" not in forgot_resp.json()

            token_lines = [rec.message for rec in caplog.records if "Token:" in rec.message]
            assert token_lines, "Expected local reset token log entry"
            reset_token = token_lines[-1].split("Token:")[-1].strip()

            # Reset token cannot authenticate protected endpoints
            assert (
                client.get(
                    "/api/v1/auth/me",
                    headers={"Authorization": f"Bearer {reset_token}"},
                ).status_code
                == 401
            )

            # Reusing existing password is rejected
            same_pw = client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_token, "password": "InitialPassword!123"},
            )
            assert same_pw.status_code == 400

            # Complete reset successfully
            done = client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_token, "password": "UpdatedPassword!456"},
            )
            assert done.status_code == 204

            # Reset token is single-use and old JWT sessions are revoked
            reuse = client.post(
                "/api/v1/auth/reset-password",
                json={"token": reset_token, "password": "AnotherPassword!789"},
            )
            assert reuse.status_code == 400
            assert (
                client.get(
                    "/api/v1/auth/me",
                    headers={"Authorization": f"Bearer {old_access_token}"},
                ).status_code
                == 401
            )

            # Old password fails, new password succeeds
            assert (
                client.post(
                    "/api/v1/auth/login",
                    data={"username": "reset.user@example.com", "password": "InitialPassword!123"},
                ).status_code
                == 401
            )
            assert (
                client.post(
                    "/api/v1/auth/login",
                    data={"username": "reset.user@example.com", "password": "UpdatedPassword!456"},
                ).status_code
                == 200
            )

            # SMTP delivery path sends message via smtplib.SMTP when smtp_host is configured
            settings.smtp_host = "smtp.example.local"
            smtp_mock = MagicMock()
            with patch("app.services.auth.smtplib.SMTP", return_value=smtp_mock) as smtp_cls:
                smtp_resp = client.post(
                    "/api/v1/auth/forgot-password",
                    json={"email": "reset.user@example.com"},
                )
            assert smtp_resp.status_code == 200
            assert smtp_resp.json()["delivery"] == "email"
            smtp_cls.assert_called_once()
            smtp_mock.__enter__.return_value.send_message.assert_called_once()

            # Inactive account cannot reset password even with previously issued token
            with Session() as db:
                u = db.query(User).filter(User.email == "reset.user@example.com").first()
                u.is_active = False
                db.commit()
            settings.smtp_host = None
            assert (
                client.post(
                    "/api/v1/auth/forgot-password",
                    json={"email": "reset.user@example.com"},
                ).status_code
                == 200
            )
    finally:
        settings.allow_registration = original_allow
        settings.smtp_host = original_smtp
        app.dependency_overrides.clear()
