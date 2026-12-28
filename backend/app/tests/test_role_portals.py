import uuid
import pytest
from fastapi import status
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config.database import Base, get_db
from app.core.permissions import (
    ROLE_ADMINISTRATOR,
    ROLE_ANALYST,
    ROLE_CONTRIBUTOR,
    ROLE_KNOWLEDGE_MANAGER,
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_VIEWER,
)
from app.models.rbac import Role, UserRole
from app.models.user import User
from app.modules.document.models import Document
from app.modules.knowledge_extraction.models import Entity, Relationship
from app.seeds.rbac_seed import seed_rbac
from app.services.auth import create_user_token, get_password_hash
from main import create_app


SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_rbac(db)
    yield db
    db.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    app = create_app()

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


def _create_user_with_role(db, email: str, role_name: str, is_superuser: bool = False) -> User:
    user = User(
        email=email,
        full_name=f"User {role_name}",
        hashed_password=get_password_hash("StrongPass!123"),
        is_active=True,
        is_superuser=is_superuser,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    role = db.query(Role).filter(Role.name == role_name).first()
    assert role is not None
    db.add(UserRole(user_id=user.id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


def _auth_header(user: User) -> dict:
    return {"Authorization": f"Bearer {create_user_token(user)}"}


def _seed_sample_knowledge(db, owner_user_id: int):
    doc1_id = str(uuid.uuid4())
    doc2_id = str(uuid.uuid4())
    doc1 = Document(
        id=doc1_id,
        document_name="Pump Maintenance Manual",
        original_filename="pump_manual.pdf",
        mime_type="application/pdf",
        extension=".pdf",
        file_size=1024,
        checksum="chk1_" + doc1_id[:8],
        storage_path="/tmp/pump_manual.pdf",
        document_category="MAINTENANCE_MANUAL",
        processing_status="COMPLETED",
        uploaded_by=str(owner_user_id),
    )
    doc2 = Document(
        id=doc2_id,
        document_name="ISO Safety Audit",
        original_filename="iso_safety.pdf",
        mime_type="application/pdf",
        extension=".pdf",
        file_size=2048,
        checksum="chk2_" + doc2_id[:8],
        storage_path="/tmp/iso_safety.pdf",
        document_category="COMPLIANCE_DOCUMENT",
        processing_status="UPLOADED",
        uploaded_by="999",
    )
    db.add_all([doc1, doc2])
    db.commit()

    ent1_id = str(uuid.uuid4())
    ent2_id = str(uuid.uuid4())
    ent1 = Entity(
        entity_id=ent1_id,
        entity_type="FAILURE",
        name="Bearing Overheat",
        normalized_name="bearing overheat",
        confidence_score=0.62,
        source_document_id=doc1_id,
        page_number=4,
    )
    ent2 = Entity(
        entity_id=ent2_id,
        entity_type="STANDARD",
        name="ISO 45001",
        normalized_name="iso 45001",
        confidence_score=0.88,
        source_document_id=doc1_id,
        page_number=1,
    )
    rel = Relationship(
        relationship_id=str(uuid.uuid4()),
        source_entity_id=ent1_id,
        target_entity_id=ent2_id,
        relationship_type="REFERENCES",
        confidence_score=0.8,
        source_document_id=doc1_id,
        evidence_text="Bearing Overheat checked against ISO 45001",
    )
    db.add_all([ent1, ent2, rel])
    db.commit()
    return doc1_id, doc2_id, ent1_id, ent2_id


@pytest.mark.parametrize(
    "role_name,expected_path,expected_accessible_count",
    [
        (ROLE_SUPER_ADMINISTRATOR, "/portal/super-admin", 6),
        (ROLE_ADMINISTRATOR, "/portal/admin", 1),
        (ROLE_KNOWLEDGE_MANAGER, "/portal/knowledge-manager", 1),
        (ROLE_ANALYST, "/portal/analyst", 1),
        (ROLE_CONTRIBUTOR, "/portal/contributor", 1),
        (ROLE_VIEWER, "/portal/viewer", 1),
    ],
)
def test_portals_directory_and_access(client, db_session, role_name, expected_path, expected_accessible_count):
    is_super = role_name == ROLE_SUPER_ADMINISTRATOR
    user = _create_user_with_role(db_session, f"{expected_path.split('/')[-1]}@indusmind.ai", role_name, is_superuser=is_super)
    resp = client.get("/api/v1/workspace/portals", headers=_auth_header(user))
    assert resp.status_code == status.HTTP_200_OK
    data = resp.json()
    assert data["primary_portal_path"] == expected_path
    assert data["primary_role"] == role_name
    accessible = [p for p in data["portals"] if p["accessible"]]
    assert len(accessible) == expected_accessible_count


def test_portal_summary_per_role_permissions(client, db_session):
    contributor = _create_user_with_role(db_session, "contrib@indusmind.ai", ROLE_CONTRIBUTOR)
    viewer = _create_user_with_role(db_session, "viewer@indusmind.ai", ROLE_VIEWER)
    analyst = _create_user_with_role(db_session, "analyst@indusmind.ai", ROLE_ANALYST)
    km = _create_user_with_role(db_session, "km@indusmind.ai", ROLE_KNOWLEDGE_MANAGER)
    admin = _create_user_with_role(db_session, "admin@indusmind.ai", ROLE_ADMINISTRATOR)
    super_admin = _create_user_with_role(db_session, "super@indusmind.ai", ROLE_SUPER_ADMINISTRATOR, is_superuser=True)

    _seed_sample_knowledge(db_session, contributor.id)

    c_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(contributor)).json()
    assert c_data["primary_portal"]["portal_path"] == "/portal/contributor"
    assert c_data["documents"]["total"] == 2
    assert c_data["documents"]["my_total"] == 1
    assert c_data["documents"]["my_completed"] == 1
    assert "knowledge" not in c_data
    assert "administration" not in c_data

    v_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(viewer)).json()
    assert v_data["primary_portal"]["portal_path"] == "/portal/viewer"
    assert v_data["documents"]["total"] == 2
    assert v_data["knowledge"]["entities"] == 2
    assert "administration" not in v_data

    a_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(analyst)).json()
    assert a_data["primary_portal"]["portal_path"] == "/portal/analyst"
    assert a_data["knowledge"]["maintenance_records"] == 1
    assert a_data["knowledge"]["compliance_records"] == 1

    km_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(km)).json()
    assert km_data["knowledge"]["low_confidence_entities"] == 1
    assert km_data["knowledge"]["unextracted_documents"] == 1
    assert "administration" not in km_data

    adm_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(admin)).json()
    assert adm_data["administration"]["users"]["total"] == 6
    assert "permission_count" not in adm_data["administration"]

    sa_data = client.get("/api/v1/workspace/portal-summary", headers=_auth_header(super_admin)).json()
    assert sa_data["administration"]["permission_count"] > 0
    assert len(sa_data["accessible_portals"]) == 6


def test_knowledge_curation_permissions_and_workflow(client, db_session):
    contributor = _create_user_with_role(db_session, "c@indusmind.ai", ROLE_CONTRIBUTOR)
    admin = _create_user_with_role(db_session, "a@indusmind.ai", ROLE_ADMINISTRATOR)
    km = _create_user_with_role(db_session, "km2@indusmind.ai", ROLE_KNOWLEDGE_MANAGER)

    _, _, ent1_id, ent2_id = _seed_sample_knowledge(db_session, contributor.id)

    assert client.get("/api/v1/workspace/curation/queue", headers=_auth_header(contributor)).status_code == 403
    assert client.get("/api/v1/workspace/curation/queue", headers=_auth_header(admin)).status_code == 200
    assert client.patch(
        f"/api/v1/workspace/curation/entities/{ent1_id}",
        json={"name": "Main Bearing Overheat"},
        headers=_auth_header(admin),
    ).status_code == 403

    q_resp = client.get("/api/v1/workspace/curation/queue", headers=_auth_header(km))
    assert q_resp.status_code == 200
    q_data = q_resp.json()
    assert len(q_data["documents"]) == 2
    assert len(q_data["entities"]) == 2

    edit_resp = client.patch(
        f"/api/v1/workspace/curation/entities/{ent1_id}",
        json={"name": "Main Bearing Overheating", "confidence_score": 0.78},
        headers=_auth_header(km),
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["name"] == "Main Bearing Overheating"

    approve_resp = client.post(
        f"/api/v1/workspace/curation/entities/{ent1_id}/approve",
        headers=_auth_header(km),
    )
    assert approve_resp.status_code == 200
    assert approve_resp.json()["approved"] is True
    assert approve_resp.json()["confidence_score"] >= 0.92

    del_resp = client.delete(
        f"/api/v1/workspace/curation/entities/{ent2_id}",
        headers=_auth_header(km),
    )
    assert del_resp.status_code == 200
