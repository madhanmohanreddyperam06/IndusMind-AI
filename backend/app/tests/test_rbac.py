"""Unit and integration tests for RBAC permissions, roles, ownership policies, and administrative endpoints."""
import pytest
from fastapi import FastAPI, status
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.models.user import User
from app.models.rbac import Role, Permission, UserRole, RolePermission, AuthorizationAuditLog
from app.core.permissions import (
    PERMISSIONS_CATALOG,
    PRIMARY_ROLES,
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_ADMINISTRATOR,
    ROLE_KNOWLEDGE_MANAGER,
    ROLE_ANALYST,
    ROLE_CONTRIBUTOR,
    ROLE_VIEWER,
)
from app.seeds.rbac_seed import seed_rbac
from app.services.authorization import AuthorizationService
from app.services.auth import create_access_token, get_password_hash
from main import create_app

# Setup SQLite in-memory database for testing
SQLALCHEMY_TEST_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    """Create a clean in-memory database and seed default RBAC roles and permissions."""
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_rbac(db)
    yield db
    db.close()
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    """Create a FastAPI test client with database dependency override."""
    app = create_app()
    from app.config.database import get_db

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


def _create_user_with_role(db, email: str, role_name: str, is_superuser: bool = False) -> User:
    """Helper to create a user and assign a specific role."""
    user = User(
        email=email,
        full_name=f"Test {role_name}",
        hashed_password=get_password_hash("password123"),
        is_active=True,
        is_superuser=is_superuser,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    role = db.query(Role).filter(Role.name == role_name).first()
    assert role is not None, f"Role {role_name} should exist"
    db.add(UserRole(user_id=user.id, role_id=role.id))
    db.commit()
    db.refresh(user)
    return user


def _auth_header(user: User) -> dict:
    """Helper to generate Authorization header for a user."""
    token = create_access_token(data={"sub": user.email})
    return {"Authorization": f"Bearer {token}"}


# -------------------------------------------------------------------------
# Test Cases
# -------------------------------------------------------------------------

def test_seed_rbac_idempotency(db_session):
    """Verify that seed_rbac can run multiple times cleanly without duplicate records."""
    seed_rbac(db_session)
    roles_count = db_session.query(Role).count()
    perms_count = db_session.query(Permission).count()

    assert roles_count == len(PRIMARY_ROLES)
    assert perms_count == len(PERMISSIONS_CATALOG)


def test_super_administrator_has_all_permissions(db_session):
    """Verify Super Administrator possesses full permissions catalog."""
    super_admin = _create_user_with_role(db_session, "superadmin@indusmind.ai", ROLE_SUPER_ADMINISTRATOR, is_superuser=True)
    perms = AuthorizationService.get_user_permissions(db_session, super_admin.id)

    for perm in PERMISSIONS_CATALOG.keys():
        assert perm in perms
        assert AuthorizationService.has_permission(db_session, super_admin, perm) is True


def test_unauthenticated_request_returns_401(client):
    """Verify endpoints return 401 Unauthorized when token is missing."""
    response = client.get("/api/v1/users")
    assert response.status_code == status.HTTP_401_UNAUTHORIZED


def test_contributor_access_and_restrictions(client, db_session):
    """Verify Contributor can view/upload documents, but cannot manage users or access audit logs (403 Forbidden)."""
    contributor = _create_user_with_role(db_session, "contributor@indusmind.ai", ROLE_CONTRIBUTOR)
    headers = _auth_header(contributor)

    # Allowed endpoint
    resp = client.get("/api/v1/documents", headers=headers)
    assert resp.status_code == status.HTTP_200_OK

    # Forbidden endpoint: Users management
    resp = client.get("/api/v1/users", headers=headers)
    assert resp.status_code == status.HTTP_403_FORBIDDEN
    assert "You don't have permission" in resp.json()["detail"]

    # Forbidden endpoint: Audit logs
    resp = client.get("/api/v1/audit-logs", headers=headers)
    assert resp.status_code == status.HTTP_403_FORBIDDEN


def test_viewer_read_only_access(client, db_session):
    """Verify Viewer can list documents but cannot upload documents or manage users."""
    viewer = _create_user_with_role(db_session, "viewer@indusmind.ai", ROLE_VIEWER)
    headers = _auth_header(viewer)

    # Allowed: list documents
    resp = client.get("/api/v1/documents", headers=headers)
    assert resp.status_code == status.HTTP_200_OK

    # Forbidden: Upload documents
    resp = client.post("/api/v1/documents/upload", headers=headers)
    assert resp.status_code == status.HTTP_403_FORBIDDEN


def test_administrator_user_management(client, db_session):
    """Verify Administrator can list users, manage status, but cannot access permission management or alter own role."""
    admin = _create_user_with_role(db_session, "admin@indusmind.ai", ROLE_ADMINISTRATOR)
    headers = _auth_header(admin)

    # Allowed: List users
    resp = client.get("/api/v1/users", headers=headers)
    assert resp.status_code == status.HTTP_200_OK

    # Forbidden: Cannot modify permissions of roles
    resp = client.put("/api/v1/roles/1/permissions", json={"permission_ids": [1]}, headers=headers)
    assert resp.status_code == status.HTTP_403_FORBIDDEN


def test_resource_ownership_policy(db_session):
    """Verify resource ownership check: Contributor can modify own resource, but not another user's resource."""
    user1 = _create_user_with_role(db_session, "user1@indusmind.ai", ROLE_CONTRIBUTOR)
    user2 = _create_user_with_role(db_session, "user2@indusmind.ai", ROLE_CONTRIBUTOR)

    resource_user1 = {"id": "doc-101", "uploaded_by": user1.id}

    # User 1 should be authorized for own document via document.edit_own
    assert AuthorizationService.authorize_resource(
        db=db_session,
        user=user1,
        permission="document.edit",
        resource=resource_user1,
        owner_id_field="uploaded_by",
    ) is True

    # User 2 attempting to edit User 1's document should raise 403 Forbidden
    with pytest.raises(Exception) as exc_info:
        AuthorizationService.authorize_resource(
            db=db_session,
            user=user2,
            permission="document.edit",
            resource=resource_user1,
            owner_id_field="uploaded_by",
        )
    assert exc_info.value.status_code == status.HTTP_403_FORBIDDEN


def test_role_assignment_security(client, db_session):
    """Verify Super Administrator can assign roles, but ordinary users cannot modify their own roles."""
    super_admin = _create_user_with_role(db_session, "superadmin2@indusmind.ai", ROLE_SUPER_ADMINISTRATOR, is_superuser=True)
    contributor = _create_user_with_role(db_session, "user3@indusmind.ai", ROLE_CONTRIBUTOR)

    sa_headers = _auth_header(super_admin)
    contrib_headers = _auth_header(contributor)

    km_role = db_session.query(Role).filter(Role.name == ROLE_KNOWLEDGE_MANAGER).first()

    # Contributor attempting to assign self a role -> 403
    resp = client.post(f"/api/v1/users/{contributor.id}/roles", json={"role_ids": [km_role.id]}, headers=contrib_headers)
    assert resp.status_code == status.HTTP_403_FORBIDDEN

    # Super Admin assigning role to contributor -> 200 OK
    resp = client.post(f"/api/v1/users/{contributor.id}/roles", json={"role_ids": [km_role.id]}, headers=sa_headers)
    assert resp.status_code == status.HTTP_200_OK
    assert any(r["name"] == ROLE_KNOWLEDGE_MANAGER for r in resp.json()["roles"])


def test_audit_logging_on_authorization_events(client, db_session):
    """Verify authorization audit log entries are generated on login and access events."""
    admin = _create_user_with_role(db_session, "auditadmin@indusmind.ai", ROLE_ADMINISTRATOR)
    headers = _auth_header(admin)

    # Perform action
    client.get("/api/v1/users", headers=headers)

    # Query audit logs
    logs = db_session.query(AuthorizationAuditLog).filter(AuthorizationAuditLog.user_id == admin.id).all()
    assert len(logs) >= 1
    assert any(log.action == "ACCESS_GRANTED" for log in logs)
