# RBAC Migration Execution Guide

**Generated:** 2026-10-04
**Status:** IMPLEMENTATION PHASE
**Purpose:** Safe execution of RBAC migration from legacy schema to target six-role architecture

---

## Overview

This document provides the complete procedure for executing the RBAC migration that transforms the legacy UUID-based RBAC schema to the new Integer-based six-role architecture.

**Critical:** This migration must be tested against a backup/test database before production execution.

---

## Preconditions

### Database Preconditions

1. **Full Database Backup**
   - Complete backup of production database
   - Verify backup integrity
   - Store backup in secure location
   - Test restore procedure

2. **Database Schema State**
   - Database must be in legacy schema state (UUID PKs)
   - Alembic version should be `002_document_processing`
   - Legacy tables must exist: `roles`, `permissions`, `user_roles`, `role_permissions`

3. **Test Environment**
   - Clone production database to test environment
   - Verify test database is accessible
   - Test database should have same schema as production

### Application Preconditions

1. **Migration Configuration**
   - File: `app/migrations/rbac_migration_config.py`
   - All required decisions must be set:
     - `LEGACY_USER_ROLE_TARGET` → "contributor" or "knowledge_manager"
     - `DOCUMENTS_UPDATE_TARGET` → "edit" or "edit_own"
     - `RAG_QUERY_TARGET` → "semantic" or "hybrid"

2. **Code Deployment**
   - Migration script: `migrations/versions/003_migrate_legacy_rbac_to_target_schema.py`
   - Validation script: `scripts/validate_rbac_migration.py`
   - Both scripts must be deployed to the environment

3. **Stakeholder Approval**
   - Migration plan reviewed and approved
   - Ambiguous mappings resolved
   - Role mapping decisions approved
   - Permission mapping decisions approved

### Maintenance Preconditions

1. **Downtime Window**
   - Schedule maintenance window
   - Notify all users of planned downtime
   - Prepare rollback procedure
   - Estimate downtime: 5-15 minutes

2. **Rollback Strategy**
   - Document rollback steps (see "Rollback Procedure" below)
   - Test rollback on test environment
   - Ensure backup can be restored quickly
   - Prepare communication plan for rollback

---

## Migration Components

### 1. Migration Configuration

**File:** `app/migrations/rbac_migration_config.py`

This file contains the explicit migration decisions that resolve ambiguities identified in the migration plan.

**Required Decisions:**

```python
# Legacy role mapping: 'user' → Contributor or Knowledge Manager
LEGACY_USER_ROLE_TARGET = "contributor"  # or "knowledge_manager"

# Legacy permission mapping: documents:update → edit or edit_own
DOCUMENTS_UPDATE_TARGET = "edit"  # or "edit_own"

# Legacy permission mapping: rag:query → semantic or hybrid
RAG_QUERY_TARGET = "hybrid"  # or "semantic"
```

**Validation:** The migration will fail if these are not set.

### 2. Migration Script

**File:** `migrations/versions/003_migrate_legacy_rbac_to_target_schema.py`

**Revision ID:** `003_migrate_legacy_rbac`
**Revises:** `002_document_processing`

**Phase Structure:**

The migration uses explicit phases for recovery. If a phase fails, stop immediately and follow the recovery instructions for that phase.

- **PHASE 0:** Preconditions validation
  - Validates legacy schema state
  - Validates required tables exist
  - Validates no unexpected target schema exists
  - Validates all ambiguous decisions are configured

- **PHASE 1:** Legacy backup preparation
  - Captures FK constraint definitions from INFORMATION_SCHEMA
  - Creates `rbac_migration_metadata` table to record FK definitions
  - Records all FKs that reference `roles` and `permissions`

- **PHASE 2:** Legacy backup rename
  - Drops FK constraints from `user_roles` and `role_permissions` that reference `roles` and `permissions`
  - Renames legacy tables in safe dependency order:
    1. `user_roles` → `legacy_user_roles_backup`
    2. `role_permissions` → `legacy_role_permissions_backup`
    3. `roles` → `legacy_roles_backup`
    4. `permissions` → `legacy_permissions_backup`
  - Verifies all backup tables exist

- **PHASE 3:** Target schema creation
  - Creates target RBAC tables with Integer PKs
  - Creates proper FK constraints
  - Verifies schema structure

- **PHASE 4:** Data migration
  - Detects orphaned relationships (stops if found)
  - Detects duplicate role-permission mappings (logs and deduplicates)
  - Creates target roles using auto-increment (no manual IDs)
  - Creates target permissions using auto-increment
  - Creates role-permission mappings
  - Migrates user-role assignments with:
    - Preserved `assigned_by` values
    - Preserved `assigned_at` timestamps
    - Validated `assigned_by` references

- **PHASE 5:** Validation
  - Validates role count (6)
  - Validates permission count (75+)
  - Validates user-role count preservation
  - Validates FK validity
  - Validates critical permissions exist
  - Validates specific user assignments

- **PHASE 6:** Finalization
  - Creates migration mapping tables for audit
  - Performs permission accounting (all 28 legacy permissions must be accounted for)
  - Verifies and creates missing `authorization_audit_logs` indexes
  - Records successful completion in metadata table

**FK Handling:**

MySQL does not allow renaming a table if other tables have foreign key constraints referencing it. The migration:

1. Queries INFORMATION_SCHEMA to identify all FKs referencing `roles` and `permissions`
2. Records FK definitions in `rbac_migration_metadata` table for potential restoration
3. Drops only the FKs that reference `roles` and `permissions`
4. Renames tables after FKs are dropped
5. Creates new FKs in target schema

**assigned_by Preservation:**

The migration preserves the `assigned_by` field from legacy `user_roles`:

- Reads `assigned_by` from legacy data
- Validates that referenced user exists in `users.id`
- Fails migration if invalid non-NULL `assigned_by` found
- Preserves NULL values as NULL
- Preserves original `assigned_by` user IDs

**assigned_at Preservation:**

The migration preserves historical `assigned_at` timestamps:

- Reads `assigned_at` from legacy data
- Preserves original timestamps (does not replace with NOW())
- Preserves NULL values if target schema permits

**ID Generation Strategy:**

The migration uses auto-increment for both roles and permissions:

- No manual ID assignment
- Roles inserted without specifying ID
- Permissions inserted without specifying ID
- Auto-incremented IDs retrieved immediately after insert
- Roles identified by name, not numeric ID
- AUTO_INCREMENT state verified in validation

**Orphan Detection:**

The migration detects and stops on orphaned relationships:

- `user_roles.role_id` values not in `roles.id`
- `user_roles.user_id` values not in `users.id`
- `role_permissions.role_id` values not in `roles.id`
- `role_permissions.permission_id` values not in `permissions.id`

If any orphaned relationship exists, migration stops before data transformation.

**Permission Accounting:**

The migration explicitly classifies every legacy permission:

- `exact` - Direct mapping
- `transformable` - Name transformation required
- `expanded` - Multiple legacy permissions merged
- `configured` - Ambiguous mapping resolved by configuration
- `deprecated` - No target equivalent
- `unmapped` - No safe mapping possible

After processing all 28 legacy permissions, verifies:
```
mapped_count + deprecated_count + unmapped_count = total_legacy_permission_count (28)
```

If the equation does not hold, migration stops.

**Duplicate Handling:**

The migration detects duplicate legacy role-permission mappings:

- Counts occurrences of each (role_id, permission_id) combination
- Logs duplicates
- Deduplicates during transformation (preserves one logical assignment)
- Records number of duplicates removed

**MySQL DDL Limitations:**

MySQL DDL statements (CREATE TABLE, DROP TABLE, RENAME TABLE) implicitly commit transactions. This means:

- The migration cannot be rolled back automatically if it fails mid-execution
- Each phase may commit independently
- If a phase fails, manual intervention is required

**Recovery After Partial Migration:**

If migration fails:

1. Identify the failed phase from logs
2. Follow phase-specific recovery instructions:
   - **PHASE 0 failure:** No changes made, safe to retry
   - **PHASE 1 failure:** No schema changes, safe to retry
   - **PHASE 2 failure:** FKs dropped, tables may be partially renamed. Manual FK restoration required.
   - **PHASE 3 failure:** Target tables created. Drop target tables, restore from backup, restore FKs.
   - **PHASE 4 failure:** Target tables exist with partial data. Full rollback to backup recommended.
   - **PHASE 5 failure:** Validation failed. Manual inspection required.
   - **PHASE 6 failure:** Near completion. Manual inspection required.

3. For authoritative recovery, use full database restore from backup.

**Authorization Audit Log Indexes:**

The migration:

- Does NOT recreate or drop `authorization_audit_logs` table
- Preserves all historical authorization audit records
- Inspects existing indexes on `authorization_audit_logs`
- Compares against required indexes from migration 001/model
- Creates only missing indexes:
  - `ix_authorization_audit_logs_action`
  - `ix_authorization_audit_logs_created_at`
  - `ix_authorization_audit_logs_id`
  - `ix_authorization_audit_logs_permission`
  - `ix_authorization_audit_logs_user_id`

### 3. Validation Script

**File:** `scripts/validate_rbac_migration.py`

**What It Validates:**

1. **Schema Structure**
   - Target tables have correct columns
   - Primary keys are Integer type
   - No legacy columns remain

2. **Roles**
   - Exactly 6 target roles exist
   - No duplicate role names
   - All roles have correct attributes

3. **Permissions**
   - All 75+ target permissions exist
   - No duplicate permission names
   - Critical permissions verified: `document.process`, `document.process.all`, `document.view`

4. **Role-Permission Mappings**
   - Correct number of mappings
   - No duplicate mappings
   - Each role has expected permissions

5. **User-Role Assignments**
   - All users have roles
   - Foreign keys are valid
   - User #8 → Administrator
   - User #9 → Super Administrator

6. **Foreign Keys**
   - All user_roles foreign keys valid
   - All role_permissions foreign keys valid
   - No legacy UUID FKs remain

7. **AuthorizationService**
   - Can query the target schema
   - Permission resolution works
   - Resource authorization works

8. **Migration Counts**
   - Internal consistency verified
   - Backup tables exist (optional)

---

## Test Database Procedure

### Step 1: Prepare Test Database

```bash
# Backup production database
mysqldump -u root -p indusmind > production_backup_$(date +%Y%m%d).sql

# Restore to test database
mysql -u root -p indusmind_test < production_backup_$(date +%Y%m%d).sql
```

### Step 2: Configure Migration Decisions

Edit `app/migrations/rbac_migration_config.py`:

```python
# Set required decisions
LEGACY_USER_ROLE_TARGET = "contributor"  # or "knowledge_manager"
DOCUMENTS_UPDATE_TARGET = "edit"  # or "edit_own"
RAG_QUERY_TARGET = "hybrid"  # or "semantic"
```

### Step 3: Run Migration on Test Database

```bash
cd backend

# Activate virtual environment
source venv/bin/activate  # Linux/Mac
# or
venv\Scripts\activate  # Windows

# Run migration
alembic upgrade 003_migrate_legacy_rbac
```

**Expected Output:**
- Schema detection: LEGACY
- Configuration validation: PASSED
- Legacy tables renamed to *_backup
- Target tables created
- 6 roles created
- 75+ permissions created
- User-role assignments migrated
- Verification: PASSED

### Step 4: Run Validation Script

```bash
python scripts/validate_rbac_migration.py
```

**Expected Output:**
- All validation checks: PASSED
- Summary: Passed: X, Failed: 0, Warnings: 0

### Step 5: Test Authentication

```bash
# Test login with User #9 (Super Administrator)
# Should succeed and have all permissions
```

### Step 6: Test AuthorizationService

```bash
# Run Python REPL
python

from app.config.database import SessionLocal
from app.services.authorization import AuthorizationService
from app.models.user import User

db = SessionLocal()
user = db.query(User).filter(User.id == 9).first()
permissions = AuthorizationService.get_user_permissions(db, user.id)
print(f"User permissions: {len(permissions)}")
# Should return all 75+ permissions
```

### Step 7: Test Document Processing Authorization

```bash
# Test that document.process permission exists
# Test that document.process.all permission exists
# Test that AuthorizationService can resolve these permissions
```

### Step 8: Verify User Roles

```bash
# Verify User #8 has Administrator role
# Verify User #9 has Super Administrator role
```

### Step 9: Verify Foreign Keys

```bash
# Check that all foreign keys are Integer type
# Check that no UUID FKs remain in active tables
```

### Step 10: Inspect Migration Logs

```bash
# Check application logs for migration output
# Verify all counts match expected values
```

### Step 11: Verify Alembic Version

```bash
alembic current
# Should show: 003_migrate_legacy_rbac
```

### Step 12: Test Rollback (Optional)

```bash
# Test rollback on test database
alembic downgrade 002_document_processing

# Verify legacy tables restored
# Verify target tables dropped
```

### Step 13: Document Test Results

Record:
- Migration success/failure
- Validation results
- Any warnings or errors
- Rollback test results
- Recommendations for production

---

## Production Execution Checklist

### Pre-Migration Checklist

- [ ] Full database backup completed and verified
- [ ] Test database migration completed successfully
- [ ] Validation script passed on test database
- [ ] Migration configuration decisions approved
- [ ] Stakeholder approval received
- [ ] Maintenance window scheduled
- [ ] Users notified of planned downtime
- [ ] Rollback procedure documented and tested
- [ ] Team available during migration window
- [ ] Monitoring tools ready

### Migration Execution Checklist

- [ ] Application servers stopped
- [ ] Migration configuration verified
- [ ] Migration script executed: `alembic upgrade 003_migrate_legacy_rbac`
- [ ] Migration logs reviewed (no errors)
- [ ] Validation script executed: `python scripts/validate_rbac_migration.py`
- [ ] Validation passed (0 failures)
- [ ] User role assignments verified
- [ ] Critical permissions verified
- [ ] AuthorizationService tested
- [ ] Document Processing authorization tested
- [ ] Application servers started
- [ ] Smoke tests performed

### Post-Migration Checklist

- [ ] Users can log in
- [ ] User #8 can access Administrator features
- [ ] User #9 can access Super Administrator features
- [ ] Document Processing endpoints work
- [ ] No authorization errors in logs
- [ ] Audit logs functioning
- [ ] Monitoring shows normal operation
- [ ] Users notified of completion
- [ ] Legacy backup tables preserved (for 30 days)
- [ ] Migration results documented

---

## Migration Command

### Full Migration Command

```bash
cd backend
source venv/bin/activate  # or venv\Scripts\activate on Windows
alembic upgrade 003_migrate_legacy_rbac
```

### Dry Run (Preflight)

The migration script includes built-in schema detection and will refuse to run if:
- Database is already in target schema
- Configuration is incomplete
- Required tables are missing

No separate dry-run mode is needed.

---

## Expected Counts

### Legacy Data Counts

| Entity | Count |
|--------|-------|
| Roles | 4 |
| Permissions | 28 |
| User-Role Mappings | 2 |
| Role-Permission Mappings | 56 |

### Target Data Counts

| Entity | Count |
|--------|-------|
| Roles | 6 |
| Permissions | 75+ |
| User-Role Mappings | 2 (preserved) |
| Role-Permission Mappings | ~56-80 (depends on role mapping) |

### Critical Permissions

The following permissions must exist after migration:
- `document.process` ✅
- `document.process.all` ✅
- `document.view` ✅

---

## Validation Procedure

### Run Validation Script

```bash
cd backend
python scripts/validate_rbac_migration.py
```

### Expected Validation Output

The validation script now includes additional checks:

- **assigned_by preservation** - Verifies assigned_by values were preserved from legacy data
- **assigned_at preservation** - Verifies historical timestamps were preserved (not replaced with NOW())
- **No orphaned FKs** - Verifies no orphaned user_ids, role_ids, or permission_ids
- **Permission accounting** - Verifies all 28 legacy permissions are accounted for (mapped + deprecated + unmapped = 28)
- **No duplicate role-permission mappings** - Verifies no duplicates in target schema
- **Authorization audit log indexes** - Verifies all required indexes exist
- **AUTO_INCREMENT validation** - Verifies AUTO_INCREMENT values are valid
- **Migration checkpoint** - Verifies migration metadata indicates successful completion

**Expected Output:**

```
✓ Roles table has column: id
✓ Roles table has column: name
...
✓ assigned_by preservation: 2 non-NULL values match
✓ assigned_at preservation: 2/2 values are historical (not NOW())
✓ No orphaned user_ids in user_roles
✓ No orphaned role_ids in user_roles
✓ No orphaned role_ids in role_permissions
✓ No orphaned permission_ids in role_permissions
✓ Permission accounting: 26 mapped, 2 deprecated, 0 unmapped (total: 28)
✓ All 28 legacy permissions accounted for
✓ No duplicate role-permission mappings
✓ Authorization audit log index exists: ix_authorization_audit_logs_action
✓ Authorization audit log index exists: ix_authorization_audit_logs_created_at
✓ Authorization audit log index exists: ix_authorization_audit_logs_id
✓ Authorization audit log index exists: ix_authorization_audit_logs_permission
✓ Authorization audit log index exists: ix_authorization_audit_logs_user_id
✓ Roles AUTO_INCREMENT (7) is greater than max ID (6)
✓ Permissions AUTO_INCREMENT (76) is greater than max ID (75)
✓ Migration checkpoint indicates successful completion

================================================================================
VALIDATION SUMMARY
================================================================================
Passed: 60+
Failed: 0
Warnings: 0
================================================================================
✓ VALIDATION PASSED
================================================================================
```

---

## Rollback Procedure

### Important Limitations

**MySQL DDL does not support full transactional rollback.**

Due to MySQL's implicit commit behavior for DDL statements, the automatic rollback may not restore the exact original schema:

- FK constraint names may differ from original
- Index definitions may differ from original
- AUTO_INCREMENT values may differ from original
- Metadata from migration phases may remain

**For authoritative rollback to exact original state, use full database restore from backup.**

### Automatic Rollback (via Alembic)

```bash
cd backend
alembic downgrade 002_document_processing
```

**What This Does:**
- Drops target tables (role_permissions, user_roles, permissions, roles)
- Drops migration mapping tables
- Drops migration metadata table
- Renames `*_backup` back to original names
- Attempts to restore FK constraints using recorded definitions from `rbac_migration_metadata`
- Resets Alembic version to 002

**Limitations:**
- FK restoration may fail if constraint names conflict
- May not restore exact original FK definitions
- Does not guarantee exact original schema

### Manual Rollback (if Automatic Fails)

```bash
# Connect to database
mysql -u root -p indusmind

# Drop target tables (in dependency order)
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS roles;

# Drop migration mapping tables
DROP TABLE IF EXISTS migration_permission_mapping;
DROP TABLE IF EXISTS migration_role_mapping;
DROP TABLE IF EXISTS rbac_migration_metadata;

# Restore legacy tables from backup
RENAME TABLE legacy_roles_backup TO roles;
RENAME TABLE legacy_permissions_backup TO permissions;
RENAME TABLE legacy_user_roles_backup TO user_roles;
RENAME TABLE legacy_role_permissions_backup TO role_permissions;

# Restore FK constraints manually if needed
# Use the recorded FK definitions from rbac_migration_metadata if available
# Example:
ALTER TABLE user_roles ADD CONSTRAINT fk_user_roles_role_id
FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE;

ALTER TABLE user_roles ADD CONSTRAINT fk_user_roles_assigned_by
FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE role_permissions ADD CONSTRAINT fk_role_permissions_role_id
FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE;

ALTER TABLE role_permissions ADD CONSTRAINT fk_role_permissions_permission_id
FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;

# Reset Alembic version
UPDATE alembic_version SET version_num = '002_document_processing';
```

### Authoritative Rollback (Full Database Restore)

For guaranteed restoration to exact original state:

```bash
# Stop application servers
# Restore from full database backup
mysql -u root -p indusmind < production_backup_YYYYMMDD.sql
# Verify schema and data
# Start application servers
```

### Rollback Verification

After rollback, verify:
- Legacy tables restored
- Target tables dropped
- User #8 has admin role
- User #9 has superuser role
- Legacy permissions (resource:action format) present
- Application works with legacy schema
- FK constraints are functional

---

## Recovery After Partial Migration

If the migration fails during execution, follow these phase-specific recovery instructions:

### PHASE 0 Failure (Preconditions)

**Status:** No schema changes made.

**Recovery:**
- Safe to retry migration after fixing the precondition issue
- No manual intervention required

### PHASE 1 Failure (Backup Preparation)

**Status:** No schema changes made. Metadata table may exist.

**Recovery:**
- Drop `rbac_migration_metadata` table if it exists
- Safe to retry migration

```sql
DROP TABLE IF EXISTS rbac_migration_metadata;
```

### PHASE 2 Failure (Backup Rename)

**Status:** FK constraints dropped, tables may be partially renamed.

**Recovery:**
1. Check which tables were renamed
2. Rename them back to original names
3. Restore FK constraints using recorded definitions from metadata
4. Drop `rbac_migration_metadata` table

```sql
-- Check table state
SHOW TABLES LIKE '%backup%';
SHOW TABLES LIKE 'roles';
SHOW TABLES LIKE 'permissions';

-- Rename back as needed
RENAME TABLE legacy_roles_backup TO roles;
RENAME TABLE legacy_permissions_backup TO permissions;
-- etc.

-- Restore FKs from metadata definitions
-- (See Manual Rollback section for FK restoration examples)
```

### PHASE 3 Failure (Target Schema Creation)

**Status:** Target tables created with Integer PKs.

**Recovery:**
1. Drop target tables
2. Restore legacy tables from backup
3. Restore FK constraints
4. Drop metadata table

```sql
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS roles;

RENAME TABLE legacy_roles_backup TO roles;
RENAME TABLE legacy_permissions_backup TO permissions;
RENAME TABLE legacy_user_roles_backup TO user_roles;
RENAME TABLE legacy_role_permissions_backup TO role_permissions;

-- Restore FKs (see Manual Rollback section)
DROP TABLE IF EXISTS rbac_migration_metadata;
```

### PHASE 4 Failure (Data Migration)

**Status:** Target tables exist with partial data.

**Recovery:**
- **Recommended:** Full database restore from backup (most reliable)
- **Alternative:** Manual cleanup as PHASE 3 recovery, but data integrity cannot be guaranteed

### PHASE 5 Failure (Validation)

**Status:** All data migrated but validation failed.

**Recovery:**
1. Inspect validation failure reason
2. If data issue: Manual cleanup and retry migration
3. If validation logic issue: Fix validation and mark migration complete manually
4. **Recommended:** Full database restore for clean slate

### PHASE 6 Failure (Finalization)

**Status:** Migration nearly complete.

**Recovery:**
1. Inspect failure reason
2. Manual fix if simple (e.g., missing index)
3. If complex: Full database restore recommended

**Note:** At this point, the migration metadata table will show PHASE_6 status as failed. This can be manually updated if recovery is successful.

---

## Failure Conditions

The migration will fail and rollback if:

### Configuration Failures

- Migration configuration file not found
- Required decisions not set (LEGACY_USER_ROLE_TARGET, DOCUMENTS_UPDATE_TARGET, RAG_QUERY_TARGET)
- Invalid decision values

### Schema State Failures

- Database not in legacy schema (already migrated)
- Legacy tables not found
- Database connection fails

### Data Integrity Failures

- User-role count mismatch after migration
- Permission count mismatch after migration
- Critical permissions missing
- Foreign key validation fails

### AuthorizationService Failures

- AuthorizationService cannot query target schema
- Permission resolution fails
- User has no permissions after migration

### Action on Failure

1. Review migration logs for specific error
2. Check rollback was successful
3. Verify database is in consistent state
4. Investigate root cause
5. Fix issue
6. Retry migration after fix

---

## Production Execution Steps

### 1. Final Pre-Migration Check

```bash
# Verify backup exists
ls -lh production_backup_*.sql

# Verify test migration passed
# Review test documentation

# Verify configuration is set
cat app/migrations/rbac_migration_config.py
```

### 2. Stop Application Servers

```bash
# Stop all application instances
# Verify no active connections
```

### 3. Run Migration

```bash
cd backend
source venv/bin/activate
alembic upgrade 003_migrate_legacy_rbac
```

### 4. Verify Migration Success

```bash
# Check migration output for errors
# Verify all steps completed
# Verify final summary shows success
```

### 5. Run Validation

```bash
python scripts/validate_rbac_migration.py
```

### 6. If Validation Passes

```bash
# Start application servers
# Monitor logs for errors
# Perform smoke tests
```

### 7. If Validation Fails

```bash
# Rollback immediately
alembic downgrade 002_document_processing

# Investigate failure
# Do not start application servers
# Notify stakeholders
```

### 8. Post-Migration Verification

```bash
# Test user login
# Test authorization
# Test Document Processing endpoints
# Verify audit logs
# Monitor for 1 hour
```

### 9. Clean Up (After 30 Days)

```bash
# After 30 days of successful operation, drop backup tables
mysql -u root -p indusmind -e "
    DROP TABLE IF EXISTS legacy_roles_backup;
    DROP TABLE IF EXISTS legacy_permissions_backup;
    DROP TABLE IF EXISTS legacy_user_roles_backup;
    DROP TABLE IF EXISTS legacy_role_permissions_backup;
    DROP TABLE IF EXISTS migration_role_mapping;
    DROP TABLE IF EXISTS migration_permission_mapping;
"
```

---

## Risk Mitigation

### Data Loss Risk

**Mitigation:**
- Full database backup before migration
- Legacy tables renamed (not dropped)
- Automatic rollback available
- Validation script before considering migration complete

### Downtime Risk

**Mitigation:**
- Scheduled maintenance window
- User notification
- Estimated downtime: 5-15 minutes
- Quick rollback if needed

### Authorization Failure Risk

**Mitigation:**
- Comprehensive validation script
- AuthorizationService testing
- Document Processing authorization testing
- Do not consider migration complete until authorization verified

### Rollback Failure Risk

**Mitigation:**
- Test rollback on test database
- Manual rollback procedure documented
- Full database backup available
- Do not proceed to production until rollback tested

---

## Success Criteria

Migration is considered successful when:

1. ✅ Migration script completes without errors
2. ✅ Validation script passes (0 failures)
3. ✅ All 6 target roles exist
4. ✅ All 75+ target permissions exist
5. ✅ Critical permissions verified (document.process, document.process.all, document.view)
6. ✅ User-role assignments preserved (User #8 → Administrator, User #9 → Super Administrator)
7. ✅ AuthorizationService can query target schema
8. ✅ Permission resolution works correctly
9. ✅ Document Processing authorization works
10. ✅ No authorization errors in logs
11. ✅ Application operates normally
12. ✅ Users can log in and access features

---

## Contact and Support

### Migration Issues

If you encounter issues during migration:

1. Check migration logs for specific error messages
2. Review this execution guide
3. Review the migration plan: `docs/RBAC_MIGRATION_PLAN.md`
4. Test rollback procedure
5. Contact database administrator if schema issues
6. Contact development team if code issues

### Post-Migration Issues

If you encounter issues after migration:

1. Run validation script to diagnose
2. Check application logs for authorization errors
3. Verify user role assignments
4. Test with different user accounts
5. Consider rollback if issues are critical
6. Document issues for future reference

---

## Appendix: Migration Decision Template

Copy this template and fill it in before production execution:

```
RBAC Migration Decision Record

Date: _______________
Approver: _______________
Environment: _____________ (Test/Production)

Configuration Decisions:

1. Legacy 'user' role mapping:
   [ ] contributor
   [ ] knowledge_manager
   Reason: ___________________________________

2. documents:update mapping:
   [ ] edit
   [ ] edit_own
   Reason: ___________________________________

3. rag:query mapping:
   [ ] semantic
   [ ] hybrid
   Reason: ___________________________________

Test Results:

- Test migration: [ ] Passed [ ] Failed
- Validation: [ ] Passed [ ] Failed
- AuthorizationService: [ ] Passed [ ] Failed
- Document Processing: [ ] Passed [ ] Failed
- Rollback test: [ ] Passed [ ] Failed

Production Execution:

- Backup verified: [ ] Yes [ ] No
- Migration executed: [ ] Yes [ ] No
- Validation passed: [ ] Yes [ ] No
- Rollback required: [ ] Yes [ ] No

Notes:
_____________________________________________________________________
_____________________________________________________________________
_____________________________________________________________________

Sign-off:
_______________ (Name)
_______________ (Date)
```

---

**Document Version:** 1.0
**Last Updated:** 2026-10-04
**Author:** RBAC Migration Implementation
**Review Status:** Pending Test Execution
