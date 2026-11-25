"""RBAC Migration Validation Script.

This script performs read-only validation after the RBAC migration to ensure:
- Target schema is correct
- All required roles and permissions exist
- User-role assignments are preserved
- Role-permission mappings are correct
- AuthorizationService can query the schema
- No legacy UUID foreign keys remain

Usage:
    python scripts/validate_rbac_migration.py

This script is READ-ONLY and will not modify any data.
"""

import sys
import logging
from sqlalchemy import text
from app.config.database import SessionLocal
from app.core.permissions import (
    PERMISSIONS_CATALOG,
    PRIMARY_ROLES,
    ROLE_PERMISSIONS_MAPPING,
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_ADMINISTRATOR,
    ROLE_KNOWLEDGE_MANAGER,
    ROLE_ANALYST,
    ROLE_CONTRIBUTOR,
    ROLE_VIEWER,
)
from app.services.authorization import AuthorizationService
from app.models.user import User

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


class ValidationResult:
    """Container for validation results."""

    def __init__(self):
        self.passed = []
        self.failed = []
        self.warnings = []

    def add_pass(self, message):
        self.passed.append(message)
        logger.info(f"✓ {message}")

    def add_fail(self, message):
        self.failed.append(message)
        logger.error(f"✗ {message}")

    def add_warning(self, message):
        self.warnings.append(message)
        logger.warning(f"⚠ {message}")

    def is_valid(self):
        return len(self.failed) == 0

    def summary(self):
        logger.info("=" * 80)
        logger.info("VALIDATION SUMMARY")
        logger.info("=" * 80)
        logger.info(f"Passed: {len(self.passed)}")
        logger.info(f"Failed: {len(self.failed)}")
        logger.info(f"Warnings: {len(self.warnings)}")
        logger.info("=" * 80)
        return self.is_valid()


def validate_schema_structure(db, result: ValidationResult):
    """Validate that the target schema structure is correct."""
    logger.info("Validating schema structure...")

    # Check roles table structure
    columns = db.execute(text("""
        SELECT COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'roles'
        ORDER BY ORDINAL_POSITION
    """)).fetchall()

    column_names = [col[0] for col in columns]
    expected_columns = ['id', 'name', 'description', 'is_system_role', 'is_active', 'created_at', 'updated_at']

    for expected in expected_columns:
        if expected in column_names:
            result.add_pass(f"Roles table has column: {expected}")
        else:
            result.add_fail(f"Roles table missing column: {expected}")

    # Check permissions table structure
    columns = db.execute(text("""
        SELECT COLUMN_NAME, DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'permissions'
        ORDER BY ORDINAL_POSITION
    """)).fetchall()

    column_names = [col[0] for col in columns]
    expected_columns = ['id', 'name', 'module', 'description', 'created_at']

    for expected in expected_columns:
        if expected in column_names:
            result.add_pass(f"Permissions table has column: {expected}")
        else:
            result.add_fail(f"Permissions table missing column: {expected}")

    # Check primary key types are Integer
    role_pk_type = db.execute(text("""
        SELECT DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'roles'
        AND COLUMN_NAME = 'id'
        AND COLUMN_KEY = 'PRI'
    """)).fetchone()

    if role_pk_type and 'int' in role_pk_type[0].lower():
        result.add_pass("Roles primary key is Integer type")
    else:
        result.add_fail(f"Roles primary key is not Integer: {role_pk_type[0] if role_pk_type else 'None'}")

    perm_pk_type = db.execute(text("""
        SELECT DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'permissions'
        AND COLUMN_NAME = 'id'
        AND COLUMN_KEY = 'PRI'
    """)).fetchone()

    if perm_pk_type and 'int' in perm_pk_type[0].lower():
        result.add_pass("Permissions primary key is Integer type")
    else:
        result.add_fail(f"Permissions primary key is not Integer: {perm_pk_type[0] if perm_pk_type else 'None'}")


def validate_roles(db, result: ValidationResult):
    """Validate that all six target roles exist."""
    logger.info("Validating target roles...")

    # Check role count
    role_count = db.execute(text("SELECT COUNT(*) FROM roles")).fetchone()[0]
    if role_count == len(PRIMARY_ROLES):
        result.add_pass(f"Correct number of roles: {role_count}")
    else:
        result.add_fail(f"Incorrect number of roles: {role_count} (expected {len(PRIMARY_ROLES)})")

    # Check each role exists
    for role_name in PRIMARY_ROLES:
        role = db.execute(text("""
            SELECT id, name, is_system_role, is_active
            FROM roles
            WHERE name = :name
        """), {"name": role_name}).fetchone()

        if role:
            result.add_pass(f"Role exists: {role_name} (ID: {role[0]}, is_system_role={role[2]}, is_active={role[3]})")
        else:
            result.add_fail(f"Role missing: {role_name}")

    # Check for duplicate roles
    duplicate_roles = db.execute(text("""
        SELECT name, COUNT(*) as count
        FROM roles
        GROUP BY name
        HAVING COUNT(*) > 1
    """)).fetchall()

    if not duplicate_roles:
        result.add_pass("No duplicate role names")
    else:
        for name, count in duplicate_roles:
            result.add_fail(f"Duplicate role name: {name} ({count} occurrences)")


def validate_permissions(db, result: ValidationResult):
    """Validate that all target permissions exist."""
    logger.info("Validating target permissions...")

    # Check permission count
    perm_count = db.execute(text("SELECT COUNT(*) FROM permissions")).fetchone()[0]
    if perm_count == len(PERMISSIONS_CATALOG):
        result.add_pass(f"Correct number of permissions: {perm_count}")
    else:
        result.add_fail(f"Incorrect number of permissions: {perm_count} (expected {len(PERMISSIONS_CATALOG)})")

    # Check each permission exists
    for perm_name, meta in PERMISSIONS_CATALOG.items():
        perm = db.execute(text("""
            SELECT id, name, module, description
            FROM permissions
            WHERE name = :name
        """), {"name": perm_name}).fetchone()

        if perm:
            if perm[2] == meta["module"]:
                result.add_pass(f"Permission exists: {perm_name} (module={perm[2]})")
            else:
                result.add_fail(f"Permission module mismatch: {perm_name} (expected {meta['module']}, got {perm[2]})")
        else:
            result.add_fail(f"Permission missing: {perm_name}")

    # Check for duplicate permissions
    duplicate_perms = db.execute(text("""
        SELECT name, COUNT(*) as count
        FROM permissions
        GROUP BY name
        HAVING COUNT(*) > 1
    """)).fetchall()

    if not duplicate_perms:
        result.add_pass("No duplicate permission names")
    else:
        for name, count in duplicate_perms:
            result.add_fail(f"Duplicate permission name: {name} ({count} occurrences)")

    # Check critical permissions for Document Processing
    critical_permissions = ["document.process", "document.process.all", "document.view"]
    for perm in critical_permissions:
        exists = db.execute(text("""
            SELECT COUNT(*) FROM permissions WHERE name = :name
        """), {"name": perm}).fetchone()[0]
        if exists > 0:
            result.add_pass(f"Critical permission verified: {perm}")
        else:
            result.add_fail(f"Critical permission missing: {perm}")


def validate_role_permissions(db, result: ValidationResult):
    """Validate role-permission mappings."""
    logger.info("Validating role-permission mappings...")

    total_expected_mappings = sum(len(perms) for perms in ROLE_PERMISSIONS_MAPPING.values())
    total_actual_mappings = db.execute(text("SELECT COUNT(*) FROM role_permissions")).fetchone()[0]

    if total_actual_mappings == total_expected_mappings:
        result.add_pass(f"Correct number of role-permission mappings: {total_actual_mappings}")
    else:
        result.add_fail(f"Incorrect number of role-permission mappings: {total_actual_mappings} (expected {total_expected_mappings})")

    # Check for duplicate role-permission mappings
    duplicate_rp = db.execute(text("""
        SELECT role_id, permission_id, COUNT(*) as count
        FROM role_permissions
        GROUP BY role_id, permission_id
        HAVING COUNT(*) > 1
    """)).fetchall()

    if not duplicate_rp:
        result.add_pass("No duplicate role-permission mappings")
    else:
        for role_id, perm_id, count in duplicate_rp:
            result.add_fail(f"Duplicate role-permission mapping: role_id={role_id}, permission_id={perm_id} ({count} occurrences)")

    # Validate each role has its expected permissions
    for role_name, expected_perms in ROLE_PERMISSIONS_MAPPING.items():
        role = db.execute(text("SELECT id FROM roles WHERE name = :name"), {"name": role_name}).fetchone()
        if not role:
            result.add_fail(f"Cannot validate permissions for missing role: {role_name}")
            continue

        role_id = role[0]
        actual_perms = db.execute(text("""
            SELECT p.name
            FROM role_permissions rp
            JOIN permissions p ON rp.permission_id = p.id
            WHERE rp.role_id = :role_id
        """), {"role_id": role_id}).fetchall()

        actual_perm_names = {perm[0] for perm in actual_perms}
        expected_perm_set = set(expected_perms)

        if actual_perm_names == expected_perm_set:
            result.add_pass(f"Role {role_name} has correct permissions ({len(actual_perm_names)})")
        else:
            missing = expected_perm_set - actual_perm_names
            extra = actual_perm_names - expected_perm_set
            if missing:
                result.add_fail(f"Role {role_name} missing permissions: {missing}")
            if extra:
                result.add_warning(f"Role {role_name} has extra permissions: {extra}")


def validate_user_roles(db, result: ValidationResult):
    """Validate user-role assignments."""
    logger.info("Validating user-role assignments...")

    # Check that all users still have roles
    users_without_roles = db.execute(text("""
        SELECT u.id
        FROM users u
        LEFT JOIN user_roles ur ON u.id = ur.user_id
        WHERE ur.id IS NULL
    """)).fetchall()

    if not users_without_roles:
        result.add_pass("All users have role assignments")
    else:
        for user_id in users_without_roles:
            result.add_fail(f"User without role assignment: {user_id[0]}")

    # Validate foreign keys are valid
    invalid_user_fks = db.execute(text("""
        SELECT ur.id
        FROM user_roles ur
        LEFT JOIN users u ON ur.user_id = u.id
        WHERE u.id IS NULL
    """)).fetchall()

    if not invalid_user_fks:
        result.add_pass("All user_roles.user_id foreign keys are valid")
    else:
        for ur_id in invalid_user_fks:
            result.add_fail(f"Invalid user_roles.user_id foreign key: {ur_id[0]}")

    invalid_role_fks = db.execute(text("""
        SELECT ur.id
        FROM user_roles ur
        LEFT JOIN roles r ON ur.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchall()

    if not invalid_role_fks:
        result.add_pass("All user_roles.role_id foreign keys are valid")
    else:
        for ur_id in invalid_role_fks:
            result.add_fail(f"Invalid user_roles.role_id foreign key: {ur_id[0]}")

    # Validate specific user assignments
    # User #8 should be Administrator
    user_8_role = db.execute(text("""
        SELECT r.name FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = 8
    """)).fetchone()

    if user_8_role:
        if user_8_role[0] == ROLE_ADMINISTRATOR:
            result.add_pass(f"User #8 assigned to Administrator")
        else:
            result.add_warning(f"User #8 assigned to {user_8_role[0]} (expected Administrator)")
    else:
        result.add_fail("User #8 has no role assigned")

    # User #9 should be Super Administrator
    user_9_role = db.execute(text("""
        SELECT r.name FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = 9
    """)).fetchone()

    if user_9_role:
        if user_9_role[0] == ROLE_SUPER_ADMINISTRATOR:
            result.add_pass(f"User #9 assigned to Super Administrator")
        else:
            result.add_warning(f"User #9 assigned to {user_9_role[0]} (expected Super Administrator)")
    else:
        result.add_fail("User #9 has no role assigned")


def validate_role_permission_fks(db, result: ValidationResult):
    """Validate role-permission foreign keys."""
    logger.info("Validating role-permission foreign keys...")

    invalid_role_fks = db.execute(text("""
        SELECT rp.id
        FROM role_permissions rp
        LEFT JOIN roles r ON rp.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchall()

    if not invalid_role_fks:
        result.add_pass("All role_permissions.role_id foreign keys are valid")
    else:
        for rp_id in invalid_role_fks:
            result.add_fail(f"Invalid role_permissions.role_id foreign key: {rp_id[0]}")

    invalid_perm_fks = db.execute(text("""
        SELECT rp.id
        FROM role_permissions rp
        LEFT JOIN permissions p ON rp.permission_id = p.id
        WHERE p.id IS NULL
    """)).fetchall()

    if not invalid_perm_fks:
        result.add_pass("All role_permissions.permission_id foreign keys are valid")
    else:
        for rp_id in invalid_perm_fks:
            result.add_fail(f"Invalid role_permissions.permission_id foreign key: {rp_id[0]}")


def validate_authorization_service(db, result: ValidationResult):
    """Validate that AuthorizationService can query the target schema."""
    logger.info("Validating AuthorizationService compatibility...")

    try:
        # Test get_user_roles
        user_id = 9  # Super Administrator
        roles = AuthorizationService.get_user_roles(db, user_id)
        if roles:
            result.add_pass(f"AuthorizationService.get_user_roles works for user {user_id}")
        else:
            result.add_fail(f"AuthorizationService.get_user_roles returned no roles for user {user_id}")

        # Test get_user_permissions
        permissions = AuthorizationService.get_user_permissions(db, user_id)
        if permissions:
            result.add_pass(f"AuthorizationService.get_user_permissions works for user {user_id} ({len(permissions)} permissions)")
        else:
            result.add_fail(f"AuthorizationService.get_user_permissions returned no permissions for user {user_id}")

        # Test has_permission
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            has_perm = AuthorizationService.has_permission(db, user, "document.view")
            if has_perm:
                result.add_pass("AuthorizationService.has_permission works for document.view")
            else:
                result.add_fail("AuthorizationService.has_permission returned False for document.view (expected True for Super Administrator)")
        else:
            result.add_fail(f"User {user_id} not found for AuthorizationService test")

    except Exception as e:
        result.add_fail(f"AuthorizationService test failed: {e}")


def validate_no_legacy_uuid_fks(db, result: ValidationResult):
    """Validate that no legacy UUID foreign keys remain in active tables."""
    logger.info("Validating no legacy UUID foreign keys remain...")

    # Check user_roles.role_id is Integer type
    role_id_type = db.execute(text("""
        SELECT DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'user_roles'
        AND COLUMN_NAME = 'role_id'
    """)).fetchone()

    if role_id_type and 'int' in role_id_type[0].lower():
        result.add_pass("user_roles.role_id is Integer type")
    else:
        result.add_fail(f"user_roles.role_id is not Integer: {role_id_type[0] if role_id_type else 'None'}")

    # Check role_permissions.role_id is Integer type
    rp_role_id_type = db.execute(text("""
        SELECT DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'role_permissions'
        AND COLUMN_NAME = 'role_id'
    """)).fetchone()

    if rp_role_id_type and 'int' in rp_role_id_type[0].lower():
        result.add_pass("role_permissions.role_id is Integer type")
    else:
        result.add_fail(f"role_permissions.role_id is not Integer: {rp_role_id_type[0] if rp_role_id_type else 'None'}")

    # Check role_permissions.permission_id is Integer type
    rp_perm_id_type = db.execute(text("""
        SELECT DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'role_permissions'
        AND COLUMN_NAME = 'permission_id'
    """)).fetchone()

    if rp_perm_id_type and 'int' in rp_perm_id_type[0].lower():
        result.add_pass("role_permissions.permission_id is Integer type")
    else:
        result.add_fail(f"role_permissions.permission_id is not Integer: {rp_perm_id_type[0] if rp_perm_id_type else 'None'}")


def validate_migration_counts(db, result: ValidationResult):
    """Validate that migration counts are internally consistent."""
    logger.info("Validating migration counts...")

    # Check backup tables exist
    backup_tables = db.execute(text("""
        SELECT TABLE_NAME
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME LIKE '%_backup'
    """)).fetchall()

    if backup_tables:
        result.add_pass(f"Legacy backup tables exist: {[t[0] for t in backup_tables]}")
    else:
        result.add_warning("No legacy backup tables found (may have been cleaned up)")

    # Check migration mapping tables exist
    mapping_tables = db.execute(text("""
        SELECT TABLE_NAME
        FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME LIKE 'migration_%'
    """)).fetchall()

    if mapping_tables:
        result.add_pass(f"Migration mapping tables exist: {[t[0] for t in mapping_tables]}")
    else:
        result.add_warning("No migration mapping tables found (may have been cleaned up)")

    # Check migration metadata table exists
    metadata_exists = db.execute(text("""
        SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'rbac_migration_metadata'
    """)).fetchone()[0]

    if metadata_exists > 0:
        result.add_pass("Migration metadata table exists")
        # Check for successful completion
        completed = db.execute(text("""
            SELECT COUNT(*) FROM rbac_migration_metadata
            WHERE migration_revision = '003_migrate_legacy_rbac'
            AND phase = 'PHASE_6'
            AND status = 'COMPLETED'
        """)).fetchone()[0]
        if completed > 0:
            result.add_pass("Migration checkpoint indicates successful completion")
        else:
            result.add_warning("Migration checkpoint does not indicate successful completion")
    else:
        result.add_warning("Migration metadata table not found")


def validate_assigned_by_preservation(db, result: ValidationResult):
    """Validate that assigned_by values were preserved."""
    logger.info("Validating assigned_by preservation...")

    # Check if backup table exists
    backup_exists = db.execute(text("""
        SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'legacy_user_roles_backup'
    """)).fetchone()[0]

    if backup_exists == 0:
        result.add_warning("Legacy user_roles backup not found, cannot validate assigned_by preservation")
        return

    # Compare assigned_by values between backup and current
    backup_assigned_by = db.execute(text("""
        SELECT assigned_by FROM legacy_user_roles_backup WHERE assigned_by IS NOT NULL
    """)).fetchall()
    current_assigned_by = db.execute(text("""
        SELECT assigned_by FROM user_roles WHERE assigned_by IS NOT NULL
    """)).fetchall()

    backup_count = len(backup_assigned_by)
    current_count = len(current_assigned_by)

    if backup_count == current_count:
        result.add_pass(f"assigned_by preservation: {current_count} non-NULL values match")
    else:
        result.add_fail(f"assigned_by preservation mismatch: backup={backup_count}, current={current_count}")


def validate_assigned_at_preservation(db, result: ValidationResult):
    """Validate that assigned_at values were preserved."""
    logger.info("Validating assigned_at preservation...")

    # Check if backup table exists
    backup_exists = db.execute(text("""
        SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'legacy_user_roles_backup'
    """)).fetchone()[0]

    if backup_exists == 0:
        result.add_warning("Legacy user_roles backup not found, cannot validate assigned_at preservation")
        return

    # Check that not all assigned_at values are NOW() (indicates preservation)
    current_assigned_at = db.execute(text("""
        SELECT COUNT(*) FROM user_roles
        WHERE assigned_at < DATE_SUB(NOW(), INTERVAL 1 MINUTE)
    """)).fetchone()[0]

    total = db.execute(text("SELECT COUNT(*) FROM user_roles")).fetchone()[0]

    if current_assigned_at > 0 or total == 0:
        result.add_pass(f"assigned_at preservation: {current_assigned_at}/{total} values are historical (not NOW())")
    else:
        result.add_warning("All assigned_at values appear to be NOW() (may indicate historical timestamps were not preserved)")


def validate_no_orphaned_fks(db, result: ValidationResult):
    """Validate that no orphaned foreign keys exist."""
    logger.info("Validating no orphaned foreign keys...")

    # Check for orphaned user_roles.user_id
    orphaned_user_ids = db.execute(text("""
        SELECT COUNT(*) FROM user_roles ur
        LEFT JOIN users u ON ur.user_id = u.id
        WHERE u.id IS NULL
    """)).fetchone()[0]

    if orphaned_user_ids == 0:
        result.add_pass("No orphaned user_ids in user_roles")
    else:
        result.add_fail(f"Found {orphaned_user_ids} orphaned user_ids in user_roles")

    # Check for orphaned user_roles.role_id
    orphaned_role_ids = db.execute(text("""
        SELECT COUNT(*) FROM user_roles ur
        LEFT JOIN roles r ON ur.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchone()[0]

    if orphaned_role_ids == 0:
        result.add_pass("No orphaned role_ids in user_roles")
    else:
        result.add_fail(f"Found {orphaned_role_ids} orphaned role_ids in user_roles")

    # Check for orphaned role_permissions.role_id
    orphaned_rp_role_ids = db.execute(text("""
        SELECT COUNT(*) FROM role_permissions rp
        LEFT JOIN roles r ON rp.role_id = r.id
        WHERE r.id IS NULL
    """)).fetchone()[0]

    if orphaned_rp_role_ids == 0:
        result.add_pass("No orphaned role_ids in role_permissions")
    else:
        result.add_fail(f"Found {orphaned_rp_role_ids} orphaned role_ids in role_permissions")

    # Check for orphaned role_permissions.permission_id
    orphaned_perm_ids = db.execute(text("""
        SELECT COUNT(*) FROM role_permissions rp
        LEFT JOIN permissions p ON rp.permission_id = p.id
        WHERE p.id IS NULL
    """)).fetchone()[0]

    if orphaned_perm_ids == 0:
        result.add_pass("No orphaned permission_ids in role_permissions")
    else:
        result.add_fail(f"Found {orphaned_perm_ids} orphaned permission_ids in role_permissions")


def validate_permission_accounting(db, result: ValidationResult):
    """Validate that all 28 legacy permissions are accounted for."""
    logger.info("Validating permission accounting...")

    # Check if mapping table exists
    mapping_exists = db.execute(text("""
        SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'migration_permission_mapping'
    """)).fetchone()[0]

    if mapping_exists == 0:
        result.add_warning("Migration permission mapping table not found, cannot validate accounting")
        return

    # Count by status
    mapped = db.execute(text("""
        SELECT COUNT(*) FROM migration_permission_mapping WHERE mapping_status IN ('exact', 'transformable', 'expanded', 'configured')
    """)).fetchone()[0]

    deprecated = db.execute(text("""
        SELECT COUNT(*) FROM migration_permission_mapping WHERE mapping_status = 'deprecated'
    """)).fetchone()[0]

    unmapped = db.execute(text("""
        SELECT COUNT(*) FROM migration_permission_mapping WHERE mapping_status = 'unmapped'
    """)).fetchone()[0]

    total = db.execute(text("SELECT COUNT(*) FROM migration_permission_mapping")).fetchone()[0]

    if mapped + deprecated + unmapped == total:
        result.add_pass(f"Permission accounting: {mapped} mapped, {deprecated} deprecated, {unmapped} unmapped (total: {total})")
    else:
        result.add_fail(f"Permission accounting mismatch: {mapped} + {deprecated} + {unmapped} != {total}")

    if unmapped > 0:
        result.add_warning(f"{unmapped} legacy permissions are unmapped")

    # Verify total is 28
    if total == 28:
        result.add_pass(f"All 28 legacy permissions accounted for")
    else:
        result.add_fail(f"Expected 28 legacy permissions, found {total}")


def validate_no_duplicate_role_permissions(db, result: ValidationResult):
    """Validate that no duplicate role-permission mappings exist."""
    logger.info("Validating no duplicate role-permission mappings...")

    duplicates = db.execute(text("""
        SELECT role_id, permission_id, COUNT(*) as count
        FROM role_permissions
        GROUP BY role_id, permission_id
        HAVING COUNT(*) > 1
    """)).fetchall()

    if not duplicates:
        result.add_pass("No duplicate role-permission mappings")
    else:
        for role_id, perm_id, count in duplicates:
            result.add_fail(f"Duplicate role-permission mapping: role_id={role_id}, permission_id={perm_id}, count={count}")


def validate_audit_log_indexes(db, result: ValidationResult):
    """Validate that authorization_audit_logs has required indexes."""
    logger.info("Validating authorization_audit_logs indexes...")

    required_indexes = [
        'ix_authorization_audit_logs_action',
        'ix_authorization_audit_logs_created_at',
        'ix_authorization_audit_logs_id',
        'ix_authorization_audit_logs_permission',
        'ix_authorization_audit_logs_user_id'
    ]

    for index_name in required_indexes:
        exists = db.execute(text("""
            SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
            WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_NAME = 'authorization_audit_logs'
            AND INDEX_NAME = :index_name
        """), {"index_name": index_name}).fetchone()[0]
        if exists > 0:
            result.add_pass(f"Authorization audit log index exists: {index_name}")
        else:
            result.add_fail(f"Authorization audit log index missing: {index_name}")


def validate_auto_increment(db, result: ValidationResult):
    """Validate that AUTO_INCREMENT values are valid."""
    logger.info("Validating AUTO_INCREMENT values...")

    # Check roles AUTO_INCREMENT
    roles_max_id = db.execute(text("SELECT MAX(id) FROM roles")).fetchone()[0] or 0
    roles_auto_inc = db.execute(text("""
        SELECT AUTO_INCREMENT FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles'
    """)).fetchone()[0]

    if roles_auto_inc and roles_auto_inc > roles_max_id:
        result.add_pass(f"Roles AUTO_INCREMENT ({roles_auto_inc}) is greater than max ID ({roles_max_id})")
    else:
        result.add_warning(f"Roles AUTO_INCREMENT ({roles_auto_inc}) may not be greater than max ID ({roles_max_id})")

    # Check permissions AUTO_INCREMENT
    perms_max_id = db.execute(text("SELECT MAX(id) FROM permissions")).fetchone()[0] or 0
    perms_auto_inc = db.execute(text("""
        SELECT AUTO_INCREMENT FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'permissions'
    """)).fetchone()[0]

    if perms_auto_inc and perms_auto_inc > perms_max_id:
        result.add_pass(f"Permissions AUTO_INCREMENT ({perms_auto_inc}) is greater than max ID ({perms_max_id})")
    else:
        result.add_warning(f"Permissions AUTO_INCREMENT ({perms_auto_inc}) may not be greater than max ID ({perms_max_id})")


def main():
    """Run all validation checks."""
    logger.info("Starting RBAC migration validation...")
    logger.info("This is a READ-ONLY validation. No data will be modified.")

    db = SessionLocal()
    result = ValidationResult()

    try:
        validate_schema_structure(db, result)
        validate_roles(db, result)
        validate_permissions(db, result)
        validate_role_permissions(db, result)
        validate_user_roles(db, result)
        validate_role_permission_fks(db, result)
        validate_authorization_service(db, result)
        validate_no_legacy_uuid_fks(db, result)
        validate_migration_counts(db, result)
        validate_assigned_by_preservation(db, result)
        validate_assigned_at_preservation(db, result)
        validate_no_orphaned_fks(db, result)
        validate_permission_accounting(db, result)
        validate_no_duplicate_role_permissions(db, result)
        validate_audit_log_indexes(db, result)
        validate_auto_increment(db, result)

    except Exception as e:
        logger.error(f"Validation failed with exception: {e}")
        result.add_fail(f"Validation failed with exception: {e}")
    finally:
        db.close()

    # Print summary
    is_valid = result.summary()

    if is_valid:
        logger.info("✓ VALIDATION PASSED")
        return 0
    else:
        logger.error("✗ VALIDATION FAILED")
        return 1


if __name__ == "__main__":
    sys.exit(main())
