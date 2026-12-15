"""Idempotent seed process for RBAC roles, permissions, mappings,."""
from sqlalchemy.orm import Session
from app.models.rbac import Role, Permission, RolePermission
from app.core.permissions import (
    PERMISSIONS_CATALOG,
    PRIMARY_ROLES,
    ROLE_DESCRIPTIONS,
    ROLE_PERMISSIONS_MAPPING,
)
from app.core.logging import setup_logging

logger = setup_logging()


def seed_rbac(db: Session) -> None:
    """Seed permissions, roles, role-permission mappings, preserving previously edited role grants."""
    logger.info("Starting RBAC seeding process...")

    permission_records = {}
    for perm_name, meta in PERMISSIONS_CATALOG.items():
        existing_perm = db.query(Permission).filter(Permission.name == perm_name).first()
        if not existing_perm:
            existing_perm = Permission(
                name=perm_name,
                module=meta["module"],
                description=meta["description"],
            )
            db.add(existing_perm)
            db.flush()
            logger.info(f"Seeded permission: {perm_name}")
        permission_records[perm_name] = existing_perm

    role_records = {}
    new_roles = set()
    for role_name in PRIMARY_ROLES:
        existing_role = db.query(Role).filter(Role.name == role_name).first()
        if not existing_role:
            new_roles.add(role_name)
            existing_role = Role(
                name=role_name,
                description=ROLE_DESCRIPTIONS.get(role_name, ""),
                is_system_role=True,
                is_active=True,
            )
            db.add(existing_role)
            db.flush()
            logger.info(f"Seeded role: {role_name}")
        role_records[role_name] = existing_role


    for role_name, perm_names in ROLE_PERMISSIONS_MAPPING.items():
        if role_name not in new_roles:
            continue
        role = role_records[role_name]
        for perm_name in perm_names:
            perm = permission_records.get(perm_name)
            if not perm:
                continue

            db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    db.commit()
    logger.info("Seeded role-permission mappings successfully.")


if __name__ == "__main__":
    from app.config.database import SessionLocal
    db = SessionLocal()
    try:
        seed_rbac(db)
    finally:
        db.close()
