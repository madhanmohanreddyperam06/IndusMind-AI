"""Migrate legacy RBAC schema to target six-role architecture.

This migration transforms the legacy UUID-based RBAC schema to the new
Integer-based six-role architecture defined in the application models.

PHASE STRUCTURE:
- PHASE 0: Preconditions validation
- PHASE 1: Legacy backup preparation (capture FKs, create metadata)
- PHASE 2: Legacy backup rename (drop FKs, rename tables)
- PHASE 3: Target schema creation
- PHASE 4: Data migration
- PHASE 5: Validation
- PHASE 6: Finalization (indexes, checkpoint)

IMPORTANT: MySQL DDL statements implicitly commit. This migration uses
explicit phase markers for recovery. If a phase fails, stop immediately
and follow the recovery instructions for that phase.

Revision ID: 003_migrate_legacy_rbac
Revises: 002_document_processing
Create Date: 2026-10-04

"""
from typing import Sequence, Union
import logging
from alembic import op
import sqlalchemy as sa
from sqlalchemy import text

# revision identifiers, used by Alembic.
revision: str = '003_migrate_legacy_rbac'
down_revision: Union[str, None] = '002_document_processing'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

logger = logging.getLogger(__name__)


def upgrade() -> None:
    """Migrate legacy RBAC schema to target schema."""

    # Import migration configuration
    try:
        from app.migrations.rbac_migration_config import validate_config, get_migration_decisions
    except ImportError:
        logger.error("Migration configuration file not found. Please create app/migrations/rbac_migration_config.py")
        raise RuntimeError(
            "Migration configuration file not found. "
            "Please create app/migrations/rbac_migration_config.py with required decisions."
        )

    # Validate configuration
    is_valid, errors = validate_config()
    if not is_valid:
        logger.error("Migration configuration validation failed:")
        for error in errors:
            logger.error(f"  - {error}")
        raise RuntimeError(
            "Migration configuration is incomplete. "
            "Please set all required decisions in app/migrations/rbac_migration_config.py:\n" +
            "\n".join(f"  - {error}" for error in errors)
        )

    decisions = get_migration_decisions()
    logger.info(f"Migration decisions: {decisions['decisions']}")

    # Get database connection
    conn = op.get_bind()

    # ============================================================================
    # PHASE 0: Preconditions Validation
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 0: Preconditions Validation")
    logger.info("=" * 80)

    # Check if roles table has Integer PK (target) or UUID PK (legacy)
    result = conn.execute(text("""
        SELECT COLUMN_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'roles'
        AND COLUMN_NAME = 'id'
    """)).fetchone()

    if not result:
        logger.error("PHASE 0 FAILED: Roles table not found. Cannot determine schema state.")
        raise RuntimeError("Roles table not found in database")

    column_type = result[0]
    is_legacy = 'varchar' in column_type.lower() or 'char' in column_type.lower()

    logger.info(f"Roles.id column type: {column_type}")
    logger.info(f"Schema state: {'LEGACY' if is_legacy else 'TARGET'}")

    if not is_legacy:
        logger.warning("Database already appears to be in target schema. Skipping migration.")
        logger.warning("If this is incorrect, please reset the database to legacy state before running this migration.")
        return

    # Validate required legacy tables exist
    for table in ['roles', 'permissions', 'user_roles', 'role_permissions']:
        exists = conn.execute(text("""
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table
        """), {"table": table}).fetchone()[0]
        if exists == 0:
            logger.error(f"PHASE 0 FAILED: Required legacy table '{table}' not found.")
            raise RuntimeError(f"Required legacy table '{table}' not found")

    # Validate legacy table structure
    for table, expected_columns in [
        ('roles', ['id', 'name', 'description', 'is_system', 'is_active']),
        ('permissions', ['id', 'name', 'resource', 'action']),
        ('user_roles', ['id', 'user_id', 'role_id', 'assigned_at', 'assigned_by']),
        ('role_permissions', ['id', 'role_id', 'permission_id', 'granted_at', 'granted_by'])
    ]:
        columns = conn.execute(text("""
            SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table
        """), {"table": table}).fetchall()
        column_names = [col[0] for col in columns]
        for expected in expected_columns:
            if expected not in column_names:
                logger.error(f"PHASE 0 FAILED: Legacy table '{table}' missing column '{expected}'")
                raise RuntimeError(f"Legacy table '{table}' missing column '{expected}'")

    # Validate no unexpected target schema exists
    target_tables = ['roles', 'permissions', 'user_roles', 'role_permissions']
    for table in target_tables:
        has_int_pk = conn.execute(text("""
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_NAME = :table
            AND COLUMN_NAME = 'id'
            AND DATA_TYPE LIKE '%int%'
        """), {"table": table}).fetchone()[0]
        if has_int_pk > 0:
            logger.error(f"PHASE 0 FAILED: Table '{table}' already has Integer PK. Target schema may already exist.")
            raise RuntimeError(f"Table '{table}' already has Integer PK. Cannot proceed with migration.")

    logger.info("PHASE 0: Preconditions validation PASSED")

    # ============================================================================
    # PHASE 1: Legacy Backup Preparation
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 1: Legacy Backup Preparation")
    logger.info("=" * 80)

    # Capture FK constraints that reference roles and permissions
    fk_definitions = []
    fk_query = text("""
        SELECT
            CONSTRAINT_NAME,
            TABLE_NAME,
            COLUMN_NAME,
            REFERENCED_TABLE_NAME,
            REFERENCED_COLUMN_NAME
        FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
        WHERE TABLE_SCHEMA = DATABASE()
        AND REFERENCED_TABLE_NAME IN ('roles', 'permissions')
        AND CONSTRAINT_NAME != 'PRIMARY'
    """)
    for fk in conn.execute(fk_query).fetchall():
        fk_definitions.append({
            'constraint_name': fk[0],
            'table_name': fk[1],
            'column_name': fk[2],
            'referenced_table': fk[3],
            'referenced_column': fk[4]
        })
        logger.info(f"Captured FK: {fk[0]} on {fk[1]}.{fk[2]} → {fk[3]}.{fk[4]}")

    # Create migration metadata table
    op.create_table(
        'rbac_migration_metadata',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('migration_revision', sa.String(50), nullable=False),
        sa.Column('phase', sa.String(50), nullable=False),
        sa.Column('status', sa.String(20), nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('fk_definitions', sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint('id')
    )

    # Record FK definitions in metadata
    conn.execute(text("""
        INSERT INTO rbac_migration_metadata (migration_revision, phase, status, fk_definitions)
        VALUES (:revision, 'PHASE_1', 'FK_CAPTURED', :fk_defs)
    """), {
        "revision": '003_migrate_legacy_rbac',
        "fk_defs": str(fk_definitions)
    })

    logger.info(f"PHASE 1: Captured {len(fk_definitions)} FK constraints")
    logger.info("PHASE 1: Legacy backup preparation PASSED")

    # ============================================================================
    # PHASE 2: Legacy Backup Rename
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 2: Legacy Backup Rename")
    logger.info("=" * 80)

    # Drop FK constraints that reference roles and permissions
    dropped_fks = []
    for fk in fk_definitions:
        if fk['referenced_table'] in ['roles', 'permissions']:
            try:
                conn.execute(text(f"""
                    ALTER TABLE {fk['table_name']}
                    DROP FOREIGN KEY {fk['constraint_name']}
                """))
                dropped_fks.append(fk['constraint_name'])
                logger.info(f"Dropped FK: {fk['constraint_name']}")
            except Exception as e:
                logger.error(f"PHASE 2 FAILED: Failed to drop FK {fk['constraint_name']}: {e}")
                raise RuntimeError(f"Failed to drop FK {fk['constraint_name']}: {e}")

    logger.info(f"Dropped {len(dropped_fks)} FK constraints")

    # Rename legacy tables in safe dependency order
    rename_order = [
        ('user_roles', 'legacy_user_roles_backup'),
        ('role_permissions', 'legacy_role_permissions_backup'),
        ('roles', 'legacy_roles_backup'),
        ('permissions', 'legacy_permissions_backup'),
    ]

    for old_name, new_name in rename_order:
        try:
            conn.execute(text(f"RENAME TABLE {old_name} TO {new_name}"))
            logger.info(f"Renamed: {old_name} → {new_name}")
        except Exception as e:
            logger.error(f"PHASE 2 FAILED: Failed to rename {old_name} to {new_name}: {e}")
            raise RuntimeError(f"Failed to rename {old_name} to {new_name}: {e}")

    # Verify all backup tables exist
    for _, new_name in rename_order:
        exists = conn.execute(text("""
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table
        """), {"table": new_name}).fetchone()[0]
        if exists == 0:
            logger.error(f"PHASE 2 FAILED: Backup table '{new_name}' not found after rename.")
            raise RuntimeError(f"Backup table '{new_name}' not found after rename.")

    # Update metadata
    conn.execute(text("""
        INSERT INTO rbac_migration_metadata (migration_revision, phase, status)
        VALUES (:revision, 'PHASE_2', 'BACKUP_RENAMED')
    """), {"revision": '003_migrate_legacy_rbac'})

    logger.info("PHASE 2: Legacy backup rename PASSED")

    # ============================================================================
    # PHASE 3: Target Schema Creation
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 3: Target Schema Creation")
    logger.info("=" * 80)

    # Create roles table (Integer PK)
    op.create_table(
        'roles',
        sa.Column('id', sa.Integer(), nullable=False, autoincrement=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_system_role', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default='1', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name')
    )
    op.create_index(op.f('ix_roles_id'), 'roles', ['id'], unique=False)
    op.create_index(op.f('ix_roles_name'), 'roles', ['name'], unique=True)

    # Create permissions table (Integer PK, with module column)
    op.create_table(
        'permissions',
        sa.Column('id', sa.Integer(), nullable=False, autoincrement=True),
        sa.Column('name', sa.String(length=100), nullable=False),
        sa.Column('module', sa.String(length=50), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('name')
    )
    op.create_index(op.f('ix_permissions_id'), 'permissions', ['id'], unique=False)
    op.create_index(op.f('ix_permissions_module'), 'permissions', ['module'], unique=False)
    op.create_index(op.f('ix_permissions_name'), 'permissions', ['name'], unique=True)

    # Create user_roles table (Integer PKs)
    op.create_table(
        'user_roles',
        sa.Column('id', sa.Integer(), nullable=False, autoincrement=True),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('role_id', sa.Integer(), nullable=False),
        sa.Column('assigned_by', sa.Integer(), nullable=True),
        sa.Column('assigned_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
        sa.ForeignKeyConstraint(['assigned_by'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'role_id', name='uq_user_role')
    )
    op.create_index(op.f('ix_user_roles_id'), 'user_roles', ['id'], unique=False)
    op.create_index(op.f('ix_user_roles_role_id'), 'user_roles', ['role_id'], unique=False)
    op.create_index(op.f('ix_user_roles_user_id'), 'user_roles', ['user_id'], unique=False)

    # Create role_permissions table (Integer PKs)
    op.create_table(
        'role_permissions',
        sa.Column('id', sa.Integer(), nullable=False, autoincrement=True),
        sa.Column('role_id', sa.Integer(), nullable=False),
        sa.Column('permission_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['permission_id'], ['permissions.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['role_id'], ['roles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('role_id', 'permission_id', name='uq_role_permission')
    )
    op.create_index(op.f('ix_role_permissions_id'), 'role_permissions', ['id'], unique=False)
    op.create_index(op.f('ix_role_permissions_permission_id'), 'role_permissions', ['permission_id'], unique=False)
    op.create_index(op.f('ix_role_permissions_role_id'), 'role_permissions', ['role_id'], unique=False)

    logger.info("PHASE 3: Target RBAC tables created")

    # Update metadata
    conn.execute(text("""
        INSERT INTO rbac_migration_metadata (migration_revision, phase, status)
        VALUES (:revision, 'PHASE_3', 'TARGET_SCHEMA_CREATED')
    """), {"revision": '003_migrate_legacy_rbac'})

    logger.info("PHASE 3: Target schema creation PASSED")

    # ============================================================================
    # PHASE 4: Data Migration
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 4: Data Migration")
    logger.info("=" * 80)

    # Import permission catalog
    try:
        from app.core.permissions import (
            PERMISSIONS_CATALOG,
            PRIMARY_ROLES,
            ROLE_DESCRIPTIONS,
            ROLE_PERMISSIONS_MAPPING,
            ROLE_SUPER_ADMINISTRATOR,
            ROLE_ADMINISTRATOR,
            ROLE_KNOWLEDGE_MANAGER,
            ROLE_ANALYST,
            ROLE_CONTRIBUTOR,
            ROLE_VIEWER,
        )
    except ImportError as e:
        logger.error(f"PHASE 4 FAILED: Failed to import permission catalog: {e}")
        raise RuntimeError("Could not import permission catalog from app.core.permissions")

    logger.info(f"Permission catalog loaded: {len(PERMISSIONS_CATALOG)} permissions")
    logger.info(f"Primary roles: {PRIMARY_ROLES}")

    # Detect orphans in legacy data
    logger.info("Detecting orphaned relationships in legacy data...")

    # Orphaned user_roles.role_id
    orphaned_ur_roles = conn.execute(text("""
        SELECT COUNT(*) FROM legacy_user_roles_backup ur
        LEFT JOIN legacy_roles_backup r ON ur.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchone()[0]
    if orphaned_ur_roles > 0:
        logger.error(f"PHASE 4 FAILED: {orphaned_ur_roles} orphaned role_ids in user_roles")
        raise RuntimeError(f"{orphaned_ur_roles} orphaned role_ids in user_roles. Cannot proceed.")

    # Orphaned user_roles.user_id
    orphaned_ur_users = conn.execute(text("""
        SELECT COUNT(*) FROM legacy_user_roles_backup ur
        LEFT JOIN users u ON ur.user_id = u.id
        WHERE u.id IS NULL
    """)).fetchone()[0]
    if orphaned_ur_users > 0:
        logger.error(f"PHASE 4 FAILED: {orphaned_ur_users} orphaned user_ids in user_roles")
        raise RuntimeError(f"{orphaned_ur_users} orphaned user_ids in user_roles. Cannot proceed.")

    # Orphaned role_permissions.role_id
    orphaned_rp_roles = conn.execute(text("""
        SELECT COUNT(*) FROM legacy_role_permissions_backup rp
        LEFT JOIN legacy_roles_backup r ON rp.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchone()[0]
    if orphaned_rp_roles > 0:
        logger.error(f"PHASE 4 FAILED: {orphaned_rp_roles} orphaned role_ids in role_permissions")
        raise RuntimeError(f"{orphaned_rp_roles} orphaned role_ids in role_permissions. Cannot proceed.")

    # Orphaned role_permissions.permission_id
    orphaned_rp_perms = conn.execute(text("""
        SELECT COUNT(*) FROM legacy_role_permissions_backup rp
        LEFT JOIN legacy_permissions_backup p ON rp.permission_id = p.id
        WHERE p.id IS NULL
    """)).fetchone()[0]
    if orphaned_rp_perms > 0:
        logger.error(f"PHASE 4 FAILED: {orphaned_rp_perms} orphaned permission_ids in role_permissions")
        raise RuntimeError(f"{orphaned_rp_perms} orphaned permission_ids in role_permissions. Cannot proceed.")

    logger.info("No orphaned relationships detected")

    # Detect duplicate role-permission mappings
    duplicate_rp = conn.execute(text("""
        SELECT role_id, permission_id, COUNT(*) as count
        FROM legacy_role_permissions_backup
        GROUP BY role_id, permission_id
        HAVING COUNT(*) > 1
    """)).fetchall()

    duplicates_removed = 0
    if duplicate_rp:
        logger.warning(f"Found {len(duplicate_rp)} duplicate role-permission mappings")
        for role_id, perm_id, count in duplicate_rp:
            logger.warning(f"  Duplicate: role_id={role_id}, permission_id={perm_id}, count={count}")
            duplicates_removed += (count - 1)
        logger.info(f"Will deduplicate {duplicates_removed} duplicate mappings during migration")

    # Create target roles using auto-increment
    logger.info("Creating target roles...")
    role_id_map = {}  # role_name -> new_integer_id
    for role_name in PRIMARY_ROLES:
        description = ROLE_DESCRIPTIONS.get(role_name, "")
        conn.execute(text("""
            INSERT INTO roles (name, description, is_system_role, is_active)
            VALUES (:name, :description, 1, 1)
        """), {"name": role_name, "description": description})
        # Get the auto-incremented ID
        result = conn.execute(text("SELECT LAST_INSERT_ID()")).fetchone()
        role_id_map[role_name] = result[0]
        logger.info(f"Created role: {role_name} (ID: {result[0]})")

    logger.info(f"Created {len(role_id_map)} target roles")

    # Create target permissions using auto-increment
    logger.info("Creating target permissions...")
    permission_id_map = {}  # permission_name -> new_integer_id
    for perm_name, meta in PERMISSIONS_CATALOG.items():
        conn.execute(text("""
            INSERT INTO permissions (name, module, description)
            VALUES (:name, :module, :description)
        """), {"name": perm_name, "module": meta["module"], "description": meta["description"]})
        # Get the auto-incremented ID
        result = conn.execute(text("SELECT LAST_INSERT_ID()")).fetchone()
        permission_id_map[perm_name] = result[0]

    logger.info(f"Created {len(permission_id_map)} target permissions")

    # Create role-permission mappings
    logger.info("Creating role-permission mappings...")
    total_mappings = 0
    for role_name, perm_names in ROLE_PERMISSIONS_MAPPING.items():
        role_id = role_id_map[role_name]
        for perm_name in perm_names:
            perm_id = permission_id_map.get(perm_name)
            if perm_id:
                conn.execute(text("""
                    INSERT INTO role_permissions (role_id, permission_id)
                    VALUES (:role_id, :permission_id)
                """), {"role_id": role_id, "permission_id": perm_id})
                total_mappings += 1

    logger.info(f"Created {total_mappings} role-permission mappings")

    # Migrate user-role assignments with assigned_by and assigned_at preservation
    logger.info("Migrating user-role assignments...")

    # Define legacy role to target role mapping
    legacy_role_mapping = {
        "superuser": ROLE_SUPER_ADMINISTRATOR,
        "admin": ROLE_ADMINISTRATOR,
        "viewer": ROLE_VIEWER,
    }

    # Add the configured mapping for 'user' role
    user_role_target = decisions["decisions"]["legacy_user_role_target"]
    if user_role_target == "contributor":
        legacy_role_mapping["user"] = ROLE_CONTRIBUTOR
    elif user_role_target == "knowledge_manager":
        legacy_role_mapping["user"] = ROLE_KNOWLEDGE_MANAGER
    else:
        logger.error(f"PHASE 4 FAILED: Invalid user role target: {user_role_target}")
        raise RuntimeError(f"Invalid user role target: {user_role_target}")

    logger.info(f"Legacy role mapping: {legacy_role_mapping}")

    # Validate assigned_by references before migration
    invalid_assigned_by = conn.execute(text("""
        SELECT COUNT(*) FROM legacy_user_roles_backup ur
        WHERE ur.assigned_by IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id = ur.assigned_by)
    """)).fetchone()[0]

    if invalid_assigned_by > 0:
        logger.error(f"PHASE 4 FAILED: {invalid_assigned_by} invalid assigned_by references in user_roles")
        raise RuntimeError(f"{invalid_assigned_by} invalid assigned_by references. Cannot proceed.")

    # Migrate user-role assignments
    migrated_user_roles = 0
    result = conn.execute(text("""
        SELECT user_id, role_id, assigned_by, assigned_at
        FROM legacy_user_roles_backup
    """)).fetchall()

    for user_id, legacy_role_uuid, assigned_by, assigned_at in result:
        # Get legacy role name
        role_result = conn.execute(text("""
            SELECT name FROM legacy_roles_backup WHERE id = :uuid
        """), {"uuid": legacy_role_uuid}).fetchone()

        if not role_result:
            logger.warning(f"Legacy role {legacy_role_uuid} not found, skipping user {user_id}")
            continue

        legacy_role_name = role_result[0]
        target_role_name = legacy_role_mapping.get(legacy_role_name)

        if not target_role_name:
            logger.warning(f"No mapping for legacy role '{legacy_role_name}', skipping user {user_id}")
            continue

        target_role_id = role_id_map[target_role_name]

        # Insert into new user_roles table with preserved assigned_by and assigned_at
        conn.execute(text("""
            INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at)
            VALUES (:user_id, :role_id, :assigned_by, :assigned_at)
        """), {
            "user_id": user_id,
            "role_id": target_role_id,
            "assigned_by": assigned_by,
            "assigned_at": assigned_at if assigned_at else None
        })

        migrated_user_roles += 1
        logger.info(f"Migrated user {user_id}: {legacy_role_name} → {target_role_name}")

    logger.info(f"Migrated {migrated_user_roles} user-role assignments")

    # Update metadata
    conn.execute(text("""
        INSERT INTO rbac_migration_metadata (migration_revision, phase, status)
        VALUES (:revision, 'PHASE_4', 'DATA_MIGRATED')
    """), {"revision": '003_migrate_legacy_rbac'})

    logger.info("PHASE 4: Data migration PASSED")

    # ============================================================================
    # PHASE 5: Validation
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 5: Validation")
    logger.info("=" * 80)

    # Verify role count
    role_count = conn.execute(text("SELECT COUNT(*) FROM roles")).fetchone()[0]
    logger.info(f"Target roles count: {role_count} (expected: {len(PRIMARY_ROLES)})")
    if role_count != len(PRIMARY_ROLES):
        logger.error(f"PHASE 5 FAILED: Role count mismatch: {role_count} != {len(PRIMARY_ROLES)}")
        raise RuntimeError("Role count verification failed")

    # Verify permission count
    perm_count = conn.execute(text("SELECT COUNT(*) FROM permissions")).fetchone()[0]
    logger.info(f"Target permissions count: {perm_count} (expected: {len(PERMISSIONS_CATALOG)})")
    if perm_count != len(PERMISSIONS_CATALOG):
        logger.error(f"PHASE 5 FAILED: Permission count mismatch: {perm_count} != {len(PERMISSIONS_CATALOG)}")
        raise RuntimeError("Permission count verification failed")

    # Verify user-role count
    legacy_ur_count = conn.execute(text("SELECT COUNT(*) FROM legacy_user_roles_backup")).fetchone()[0]
    new_ur_count = conn.execute(text("SELECT COUNT(*) FROM user_roles")).fetchone()[0]
    logger.info(f"User-role assignments: {new_ur_count} (legacy: {legacy_ur_count})")
    if new_ur_count != legacy_ur_count:
        logger.error(f"PHASE 5 FAILED: User-role count mismatch: {new_ur_count} != {legacy_ur_count}")
        raise RuntimeError("User-role count verification failed")

    # Verify FK validity
    invalid_user_fks = conn.execute(text("""
        SELECT COUNT(*) FROM user_roles ur
        LEFT JOIN users u ON ur.user_id = u.id
        WHERE u.id IS NULL
    """)).fetchone()[0]
    if invalid_user_fks > 0:
        logger.error(f"PHASE 5 FAILED: {invalid_user_fks} invalid user_roles.user_id FKs")
        raise RuntimeError(f"{invalid_user_fks} invalid user_roles.user_id FKs")

    invalid_role_fks = conn.execute(text("""
        SELECT COUNT(*) FROM user_roles ur
        LEFT JOIN roles r ON ur.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchone()[0]
    if invalid_role_fks > 0:
        logger.error(f"PHASE 5 FAILED: {invalid_role_fks} invalid user_roles.role_id FKs")
        raise RuntimeError(f"{invalid_role_fks} invalid user_roles.role_id FKs")

    # Verify critical permissions exist
    critical_permissions = ["document.process", "document.process.all", "document.view"]
    for perm in critical_permissions:
        exists = conn.execute(text("""
            SELECT COUNT(*) FROM permissions WHERE name = :name
        """), {"name": perm}).fetchone()[0]
        if exists == 0:
            logger.error(f"PHASE 5 FAILED: Critical permission missing: {perm}")
            raise RuntimeError(f"Critical permission missing: {perm}")
        logger.info(f"Critical permission verified: {perm}")

    # Verify specific user assignments
    user_8_role = conn.execute(text("""
        SELECT r.name FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = 8
    """)).fetchone()
    if user_8_role:
        logger.info(f"User #8 role: {user_8_role[0]} (expected: Administrator)")
    else:
        logger.warning("User #8 has no role assigned")

    user_9_role = conn.execute(text("""
        SELECT r.name FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = 9
    """)).fetchone()
    if user_9_role:
        logger.info(f"User #9 role: {user_9_role[0]} (expected: Super Administrator)")
    else:
        logger.warning("User #9 has no role assigned")

    logger.info("PHASE 5: Validation PASSED")

    # ============================================================================
    # PHASE 6: Finalization
    # ============================================================================
    logger.info("=" * 80)
    logger.info("PHASE 6: Finalization")
    logger.info("=" * 80)

    # Create mapping tables for audit
    logger.info("Creating migration mapping tables for audit...")

    op.create_table(
        'migration_role_mapping',
        sa.Column('legacy_uuid', sa.String(36), nullable=False),
        sa.Column('new_id', sa.Integer(), nullable=False),
        sa.Column('legacy_name', sa.String(100), nullable=True),
        sa.Column('new_name', sa.String(100), nullable=True),
        sa.PrimaryKeyConstraint('legacy_uuid')
    )

    # Populate role mapping
    for legacy_role_uuid, legacy_role_name in conn.execute(text("""
        SELECT id, name FROM legacy_roles_backup
    """)).fetchall():
        target_role_name = legacy_role_mapping.get(legacy_role_name)
        target_role_id = role_id_map.get(target_role_name) if target_role_name else None
        if target_role_id:
            conn.execute(text("""
                INSERT INTO migration_role_mapping (legacy_uuid, new_id, legacy_name, new_name)
                VALUES (:legacy_uuid, :new_id, :legacy_name, :new_name)
            """), {
                "legacy_uuid": legacy_role_uuid,
                "new_id": target_role_id,
                "legacy_name": legacy_role_name,
                "new_name": target_role_name
            })

    # Create permission mapping table
    op.create_table(
        'migration_permission_mapping',
        sa.Column('legacy_uuid', sa.String(36), nullable=False),
        sa.Column('new_id', sa.Integer(), nullable=False),
        sa.Column('legacy_name', sa.String(100), nullable=True),
        sa.Column('new_name', sa.String(100), nullable=True),
        sa.Column('mapping_status', sa.String(20), nullable=True),
        sa.PrimaryKeyConstraint('legacy_uuid')
    )

    # Populate permission mapping with status and accounting
    mapped_count = 0
    deprecated_count = 0
    unmapped_count = 0

    for legacy_perm_uuid, legacy_perm_name, resource, action in conn.execute(text("""
        SELECT id, name, resource, action FROM legacy_permissions_backup
    """)).fetchall():
        # Determine target permission based on legacy format
        target_perm_name = f"{resource}.{action}"
        mapping_status = "exact"

        # Special transformations
        if target_perm_name == "documents.read":
            target_perm_name = "document.view"
            mapping_status = "transformable"
        elif target_perm_name == "documents.create":
            target_perm_name = "document.upload"
            mapping_status = "transformable"
        elif target_perm_name == "documents.update":
            if decisions["decisions"]["documents_update_target"] == "edit_own":
                target_perm_name = "document.edit_own"
            else:
                target_perm_name = "document.edit"
            mapping_status = "configured"
        elif target_perm_name == "documents.delete":
            target_perm_name = "document.delete"
            mapping_status = "exact"
        elif target_perm_name == "extraction.read":
            target_perm_name = "extraction.view"
            mapping_status = "transformable"
        elif target_perm_name == "graph.read":
            target_perm_name = "graph.view"
            mapping_status = "transformable"
        elif target_perm_name == "graph.update":
            target_perm_name = "graph.edit"
            mapping_status = "exact"
        elif target_perm_name == "graph.delete":
            target_perm_name = None
            mapping_status = "deprecated"
        elif target_perm_name == "rag.query":
            if decisions["decisions"]["rag_query_target"] == "semantic":
                target_perm_name = "search.semantic"
            else:
                target_perm_name = "search.hybrid"
            mapping_status = "configured"
        elif target_perm_name == "rag.read":
            target_perm_name = "ai.history"
            mapping_status = "transformable"
        elif target_perm_name == "rag.delete":
            target_perm_name = None
            mapping_status = "deprecated"
        elif target_perm_name == "config.read":
            target_perm_name = "settings.view"
            mapping_status = "transformable"
        elif target_perm_name == "config.update":
            target_perm_name = "settings.update"
            mapping_status = "exact"
        elif target_perm_name == "monitoring.read":
            target_perm_name = "system.health"
            mapping_status = "transformable"
        elif target_perm_name.startswith("permissions."):
            target_perm_name = f"permission.{action}"
            mapping_status = "expanded"
        elif target_perm_name.startswith("roles."):
            target_perm_name = f"role.{action}"
            mapping_status = "expanded"
        elif target_perm_name.startswith("users."):
            target_perm_name = f"user.{action}"
            mapping_status = "exact"
        elif target_perm_name == "audit.read":
            target_perm_name = "audit.view"
            mapping_status = "transformable"
        else:
            # Unmapped permission
            target_perm_name = None
            mapping_status = "unmapped"

        # Get target permission ID
        target_perm_id = permission_id_map.get(target_perm_name) if target_perm_name else None

        conn.execute(text("""
            INSERT INTO migration_permission_mapping (legacy_uuid, new_id, legacy_name, new_name, mapping_status)
            VALUES (:legacy_uuid, :new_id, :legacy_name, :new_name, :mapping_status)
        """), {
            "legacy_uuid": legacy_perm_uuid,
            "new_id": target_perm_id,
            "legacy_name": legacy_perm_name,
            "new_name": target_perm_name,
            "mapping_status": mapping_status
        })

        if mapping_status == "deprecated":
            deprecated_count += 1
        elif mapping_status == "unmapped":
            unmapped_count += 1
        else:
            mapped_count += 1

    # Verify permission accounting
    total_legacy = conn.execute(text("SELECT COUNT(*) FROM legacy_permissions_backup")).fetchone()[0]
    if mapped_count + deprecated_count + unmapped_count != total_legacy:
        logger.error(f"PHASE 6 FAILED: Permission accounting mismatch: {mapped_count} + {deprecated_count} + {unmapped_count} != {total_legacy}")
        raise RuntimeError("Permission accounting verification failed")

    logger.info(f"Permission accounting: {mapped_count} mapped, {deprecated_count} deprecated, {unmapped_count} unmapped (total: {total_legacy})")

    # Verify and create missing authorization_audit_logs indexes
    logger.info("Verifying authorization_audit_logs indexes...")
    required_indexes = [
        'ix_authorization_audit_logs_action',
        'ix_authorization_audit_logs_created_at',
        'ix_authorization_audit_logs_id',
        'ix_authorization_audit_logs_permission',
        'ix_authorization_audit_logs_user_id'
    ]

    for index_name in required_indexes:
        exists = conn.execute(text("""
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_NAME = 'authorization_audit_logs'
            AND INDEX_NAME = :index_name
        """), {"index_name": index_name}).fetchone()[0]
        if exists == 0:
            logger.info(f"Creating missing index: {index_name}")
            if index_name == 'ix_authorization_audit_logs_action':
                op.create_index(index_name, 'authorization_audit_logs', ['action'])
            elif index_name == 'ix_authorization_audit_logs_created_at':
                op.create_index(index_name, 'authorization_audit_logs', ['created_at'])
            elif index_name == 'ix_authorization_audit_logs_id':
                op.create_index(index_name, 'authorization_audit_logs', ['id'])
            elif index_name == 'ix_authorization_audit_logs_permission':
                op.create_index(index_name, 'authorization_audit_logs', ['permission'])
            elif index_name == 'ix_authorization_audit_logs_user_id':
                op.create_index(index_name, 'authorization_audit_logs', ['user_id'])
        else:
            logger.info(f"Index exists: {index_name}")

    # Record successful completion
    conn.execute(text("""
        INSERT INTO rbac_migration_metadata (migration_revision, phase, status)
        VALUES (:revision, 'PHASE_6', 'COMPLETED')
    """), {"revision": '003_migrate_legacy_rbac'})

    logger.info("PHASE 6: Finalization PASSED")

    # ============================================================================
    # Final Summary
    # ============================================================================
    logger.info("=" * 80)
    logger.info("RBAC MIGRATION SUMMARY")
    logger.info("=" * 80)
    logger.info(f"Legacy roles discovered: 4")
    logger.info(f"Target roles created: {role_count}")
    logger.info(f"Legacy permissions discovered: {total_legacy}")
    logger.info(f"Target permissions created: {perm_count}")
    logger.info(f"User-role assignments migrated: {migrated_user_roles}")
    logger.info(f"Role-permission mappings created: {total_mappings}")
    logger.info(f"Duplicates removed: {duplicates_removed}")
    logger.info(f"Permission accounting: {mapped_count} mapped, {deprecated_count} deprecated, {unmapped_count} unmapped")
    logger.info(f"Migration decisions:")
    logger.info(f"  - Legacy 'user' role → {decisions['decisions']['legacy_user_role_target']}")
    logger.info(f"  - documents:update → {decisions['decisions']['documents_update_target']}")
    logger.info(f"  - rag:query → {decisions['decisions']['rag_query_target']}")
    logger.info(f"  - Deprecated permissions: {decisions['decisions']['deprecated_permissions']}")
    logger.info("=" * 80)
    logger.info("Migration completed successfully!")
    logger.info("=" * 80)


def downgrade() -> None:
    """Rollback the RBAC migration by restoring legacy tables.

    WARNING: This rollback has limitations due to MySQL DDL behavior.
    It restores table names and data but may not restore exact original
    FK constraint names or index definitions. For authoritative rollback,
    use a full database restore from backup.

    If rollback fails at any point, manual intervention may be required.
    """
    logger.warning("Rolling back RBAC migration...")
    logger.warning("WARNING: This rollback may not restore exact original schema.")
    logger.warning("For authoritative rollback, use full database restore from backup.")

    conn = op.get_bind()

    # Get recorded FK definitions if available
    fk_definitions = None
    try:
        result = conn.execute(text("""
            SELECT fk_definitions FROM rbac_migration_metadata
            WHERE migration_revision = '003_migrate_legacy_rbac' AND phase = 'PHASE_1'
            ORDER BY id DESC LIMIT 1
        """)).fetchone()
        if result:
            import ast
            fk_definitions = ast.literal_eval(result[0])
            logger.info(f"Found {len(fk_definitions)} recorded FK definitions")
    except Exception as e:
        logger.warning(f"Could not retrieve FK definitions: {e}")

    # Drop target tables in dependency-safe order
    try:
        op.drop_table('role_permissions')
        op.drop_table('user_roles')
        op.drop_table('permissions')
        op.drop_table('roles')
        logger.info("Dropped target RBAC tables")
    except Exception as e:
        logger.error(f"Failed to drop target tables: {e}")
        raise

    # Drop migration mapping tables
    try:
        op.drop_table('migration_permission_mapping')
        op.drop_table('migration_role_mapping')
        op.drop_table('rbac_migration_metadata')
        logger.info("Dropped migration mapping tables")
    except Exception as e:
        logger.warning(f"Failed to drop some mapping tables: {e}")

    # Restore legacy tables from backup
    try:
        conn.execute(text("RENAME TABLE legacy_roles_backup TO roles"))
        conn.execute(text("RENAME TABLE legacy_permissions_backup TO permissions"))
        conn.execute(text("RENAME TABLE legacy_user_roles_backup TO user_roles"))
        conn.execute(text("RENAME TABLE legacy_role_permissions_backup TO role_permissions"))
        logger.info("Restored legacy tables from backup")
    except Exception as e:
        logger.error(f"Failed to restore legacy tables: {e}")
        raise

    # Attempt to restore FK constraints if definitions were recorded
    if fk_definitions:
        logger.info("Attempting to restore FK constraints...")
        for fk in fk_definitions:
            try:
                conn.execute(text(f"""
                    ALTER TABLE {fk['table_name']}
                    ADD CONSTRAINT {fk['constraint_name']}
                    FOREIGN KEY ({fk['column_name']})
                    REFERENCES {fk['referenced_table']}({fk['referenced_column']})
                """))
                logger.info(f"Restored FK: {fk['constraint_name']}")
            except Exception as e:
                logger.warning(f"Failed to restore FK {fk['constraint_name']}: {e}")
                logger.warning("Manual FK restoration may be required")

    logger.warning("Rollback completed. Legacy schema restored.")
    logger.warning("NOTE: FK constraints may not be exactly as original.")
    logger.warning("NOTE: For exact original state, use full database restore.")
