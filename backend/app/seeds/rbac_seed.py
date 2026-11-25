"""Idempotent seed process for RBAC roles, permissions, mappings, and user migrations."""
from sqlalchemy.orm import Session
from app.models.user import User
from app.models.rbac import Role, Permission, UserRole, RolePermission
from app.core.permissions import (
    PERMISSIONS_CATALOG,
    PRIMARY_ROLES,
    ROLE_DESCRIPTIONS,
    ROLE_PERMISSIONS_MAPPING,
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_CONTRIBUTOR,
)
from app.core.logging import setup_logging

logger = setup_logging()


def seed_rbac(db: Session) -> None:
    """Seed permissions, roles, role-permission mappings, and assign default roles to users."""
    logger.info("Starting RBAC seeding process...")

    # 1. Seed Permissions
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

    # 2. Seed Roles
    role_records = {}
    for role_name in PRIMARY_ROLES:
        existing_role = db.query(Role).filter(Role.name == role_name).first()
        if not existing_role:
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

    db.commit()

    # 3. Seed Role-Permission Mappings
    for role_name, perm_names in ROLE_PERMISSIONS_MAPPING.items():
        role = role_records[role_name]
        for perm_name in perm_names:
            perm = permission_records.get(perm_name)
            if not perm:
                continue

            existing_mapping = (
                db.query(RolePermission)
                .filter(
                    RolePermission.role_id == role.id,
                    RolePermission.permission_id == perm.id,
                )
                .first()
            )
            if not existing_mapping:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    db.commit()
    logger.info("Seeded role-permission mappings successfully.")

    # 4. Migrate existing users without assigned roles
    users_without_roles = (
        db.query(User)
        .outerjoin(UserRole, User.id == UserRole.user_id)
        .filter(UserRole.id == None)
        .all()
    )

    super_admin_role = role_records[ROLE_SUPER_ADMINISTRATOR]
    contributor_role = role_records[ROLE_CONTRIBUTOR]

    for user in users_without_roles:
        target_role = super_admin_role if user.is_superuser else contributor_role
        user_role_entry = UserRole(
            user_id=user.id,
            role_id=target_role.id,
        )
        db.add(user_role_entry)
        logger.info(
            f"Assigned role '{target_role.name}' to existing user ID {user.id} ({user.email})"
        )

    db.commit()
    logger.info("RBAC seeding and user migration completed successfully.")


if __name__ == "__main__":
    from app.config.database import SessionLocal
    db = SessionLocal()
    try:
        seed_rbac(db)
    finally:
        db.close()
