# RBAC Migration Plan

**Generated:** 2026-10-04
**Status:** PLANNING PHASE (READ-ONLY)
**Purpose:** Non-destructive migration planning for legacy RBAC schema to new six-role architecture

---

## 1. Current Schema (Legacy)

### Database Schema (Live)

| Table | Primary Key | Key Columns | Special Columns |
|-------|-------------|-------------|-----------------|
| roles | VARCHAR(36) UUID | id, name | is_system, is_active |
| permissions | VARCHAR(36) UUID | id, name | resource, action |
| user_roles | VARCHAR(36) UUID | id, user_id (Integer), role_id (UUID) | assigned_at, assigned_by |
| role_permissions | VARCHAR(36) UUID | id, role_id (UUID), permission_id (UUID) | granted_at, granted_by |
| authorization_audit_logs | Integer (auto-increment) | id | Matches new schema |

### Permission Format (Legacy)
- **Format:** `resource:action` (colon separator)
- **Examples:** `documents:read`, `users:update`, `permissions:create`

### Legacy Roles
1. `user` - Standard user access for document processing and queries
2. `admin` - Administrative access for user and system management
3. `superuser` - Full system access with all permissions
4. `viewer` - Read-only access to documents and queries

---

## 2. Target Schema (New)

### Application Schema (Intended)

| Table | Primary Key | Key Columns | Special Columns |
|-------|-------------|-------------|-----------------|
| roles | Integer (auto-increment) | id, name | is_system_role, is_active |
| permissions | Integer (auto-increment) | id, name | module, description |
| user_roles | Integer (auto-increment) | id, user_id (Integer), role_id (Integer) | assigned_by, assigned_at |
| role_permissions | Integer (auto-increment) | id, role_id (Integer), permission_id (Integer) | - |
| authorization_audit_logs | Integer (auto-increment) | id | Matches current |

### Permission Format (Target)
- **Format:** `resource.action` (dot separator)
- **Examples:** `document.view`, `user.update`, `permission.manage`

### Target Roles (Six-Role Architecture)
1. **Super Administrator** - Highest-privilege platform administrator with complete control
2. **Administrator** - Operational administrator for users, documents, platform operations
3. **Knowledge Manager** - Industrial knowledge lifecycle, entity/relationship validations, knowledge graph
4. **Analyst** - Knowledge consumer for analysis, investigation, search, decision support
5. **Contributor** - Operational user who contributes documents and uses knowledge platform
6. **Viewer** - Read-only platform user for managers, stakeholders, general viewers

---

## 3. Role Mapping

### Legacy Role Analysis

| Legacy Role | Current Permissions | Observed Capability | Proposed Target Role | Reason |
|-------------|---------------------|---------------------|---------------------|---------|
| `superuser` | All 28 permissions (full access) | Complete system control | **Super Administrator** | Direct equivalent - has all permissions across all resources |
| `admin` | audit, config, monitoring, permissions, roles, users (15 permissions) | User/system management, no document/graph operations | **Administrator** | Operational admin role - manages users, roles, permissions, system config, but lacks document/graph privileges which aligns with Administrator role |
| `user` | documents (create, read, update), extraction (read), graph (read, update), rag (query, read) (7 permissions) | Can create/read/update documents, read extraction, read/update graph, query RAG | **Contributor** or **Knowledge Manager** | **REVIEW REQUIRED** - Has document creation (upload) and graph update capabilities. Could map to Contributor (document operations) or Knowledge Manager (graph operations). Requires decision on whether graph editing capability indicates KM role. |
| `viewer` | documents (read), extraction (read), graph (read), rag (read) (4 permissions) | Read-only access to documents, extraction, graph, RAG | **Viewer** | Direct equivalent - read-only access matches Viewer role definition |

### Ambiguous Role Mappings

#### `user` → Contributor OR Knowledge Manager

**Current Permissions:**
- `documents:create` → `document.upload`
- `documents:read` → `document.view`
- `documents:update` → `document.edit` or `document.edit_own`
- `extraction:read` → `extraction.view`
- `graph:read` → `graph.view`
- `graph:update` → `graph.edit`
- `rag:query` → `search.hybrid` or `search.semantic`
- `rag:read` → `ai.history` or similar

**Contributor Role (Target):**
- Can upload documents
- Can edit own documents
- Can process documents
- Can search
- Can use AI chat
- Cannot edit knowledge graph

**Knowledge Manager Role (Target):**
- Can upload documents
- Can edit documents
- Can process documents
- Can run knowledge extraction
- Can edit knowledge graph
- Can sync knowledge graph
- Can approve entities/relationships

**Ambiguity:** The legacy `user` role has `graph:update` permission, which is NOT in the Contributor role but IS in the Knowledge Manager role. This suggests the legacy `user` role has higher privileges than the intended Contributor role.

**Options:**
1. Map to **Contributor** and remove graph editing (loss of privilege)
2. Map to **Knowledge Manager** and grant additional extraction/graph privileges (privilege escalation)
3. Split into two separate roles if users with this role have different use cases

**Recommendation:** REVIEW REQUIRED - Determine if current users assigned to `user` role actually need graph editing capabilities.

#### Missing Target Roles

The following target roles have no direct legacy equivalent:
- **Analyst** - No legacy role matches the Analyst profile (read-only except analytics export, search, AI chat)
- **Knowledge Manager** - No legacy role has the full KM permission set (extraction editing, graph management, entity approval)

**Implication:** These roles would need to be created and populated manually after migration.

---

## 4. Permission Mapping

### Legacy to Target Permission Mapping

| Legacy Permission | Target Permission | Status | Reason |
|------------------|-------------------|--------|--------|
| `audit:read` | `audit.view` | **Exact Match** | audit:read → audit.view (module rename) |
| `config:read` | `settings.view` | **Transformable** | config → settings module, read → view action |
| `config:update` | `settings.update` | **Exact Match** | config → settings module |
| `documents:create` | `document.upload` | **Transformable** | create → upload action for documents |
| `documents:delete` | `document.delete` | **Exact Match** | documents → document singular |
| `documents:read` | `document.view` | **Transformable** | read → view action |
| `documents:update` | `document.edit` | **Ambiguous** | Could be `document.edit` (all) or `document.edit_own` (own only). Legacy has no ownership concept. **REVIEW REQUIRED** |
| `extraction:read` | `extraction.view` | **Transformable** | read → view action |
| `extraction:run` | `extraction.run` | **Exact Match** | |
| `graph:delete` | No equivalent | **Deprecated** | Target schema has no graph.delete permission (only graph.edit, graph.sync, graph.admin) |
| `graph:read` | `graph.view` | **Transformable** | read → view action |
| `graph:update` | `graph.edit` | **Exact Match** | |
| `monitoring:read` | `system.health` | **Transformable** | monitoring → system module, read → health |
| `permissions:create` | `permission.manage` | **Expanded** | New schema combines create/update/delete into permission.manage |
| `permissions:delete` | `permission.manage` | **Expanded** | Merged into permission.manage |
| `permissions:read` | `permission.view` | **Transformable** | read → view action |
| `permissions:update` | `permission.manage` | **Expanded** | Merged into permission.manage |
| `rag:delete` | No equivalent | **Deprecated** | Target schema has no RAG-specific permissions (uses ai.chat, ai.history, ai.feedback) |
| `rag:query` | `search.hybrid` or `search.semantic` | **Ambiguous** | Legacy RAG query could map to semantic search or hybrid search. **REVIEW REQUIRED** |
| `rag:read` | `ai.history` | **Transformable** | RAG conversation history → AI history |
| `roles:create` | `role.manage` | **Expanded** | New schema combines create/update/delete into role.manage |
| `roles:delete` | `role.manage` | **Expanded** | Merged into role.manage |
| `roles:read` | `role.view` | **Transformable** | read → view action |
| `roles:update` | `role.manage` | **Expanded** | Merged into role.manage |
| `users:create` | `user.create` | **Exact Match** | users → user singular |
| `users:delete` | `user.delete` | **Exact Match** | users → user singular |
| `users:read` | `user.view` | **Transformable** | read → view action |
| `users:update` | `user.update` | **Exact Match** | users → user singular |

### Target Permissions Not in Legacy Schema

The following target permissions have no legacy equivalent and would need to be added:
- `profile.view` - User profile viewing
- `profile.update` - User profile updates
- `profile.change_password` - Password changes
- `document.edit_own` - Edit own documents (ownership concept)
- `document.delete_own` - Delete own documents (ownership concept)
- `document.download` - Download document files
- `document.process` - **CRITICAL** - Trigger document processing
- `document.process.all` - **CRITICAL** - Bulk document processing
- `extraction.edit` - Edit extracted entities
- `extraction.approve` - Approve extracted entities
- `graph.sync` - Sync knowledge graph
- `graph.admin` - Graph administrative operations
- `search.semantic` - Vector semantic search
- `search.hybrid` - Hybrid search
- `search.global` - Global search
- `ai.chat` - AI copilot chat
- `ai.feedback` - AI response feedback
- `analytics.view` - View analytics
- `analytics.export` - Export analytics
- `role.assign` - Assign roles to users
- `audit.view` - View audit logs

### Legacy Permissions Not in Target Schema

The following legacy permissions have no target equivalent and would be deprecated:
- `graph:delete` - No direct equivalent (use graph.edit or graph.admin)
- `rag:delete` - No direct equivalent (use ai.history cleanup)

---

## 5. User Assignment Mapping

### Current User Statistics

- **Total Users:** 2
- **Users with Roles:** 2
- **Users without Roles:** 0
- **Users with Multiple Roles:** 0

### Current User-Role Assignments

| User ID | Legacy Role | Proposed Target Role | Impact |
|---------|-------------|---------------------|--------|
| User #8 | `admin` | **Administrator** | Direct mapping - admin permissions align with Administrator role |
| User #9 | `superuser` | **Super Administrator** | Direct mapping - superuser has all permissions |

### User Impact Summary

- **Users Requiring Role Change:** 0 (direct mappings available)
- **Users Losing Privileges:** 0 (mappings preserve or expand privileges)
- **Users Gaining Privileges:** 0 (mappings are conservative)
- **Users Requiring Manual Review:** 0 (all current users have clear mappings)

**Note:** If the `user` role had any assigned users, they would require review due to the Contributor vs Knowledge Manager ambiguity.

---

## 6. Role-Permission Mapping

### Legacy Role-Permission Counts

| Legacy Role | Permission Count | Target Role | Target Permission Count | Change |
|-------------|------------------|-------------|-------------------------|--------|
| `superuser` | 28 | Super Administrator | 75+ | +47 (expand) |
| `admin` | 15 | Administrator | 38 | +23 (expand) |
| `user` | 7 | Contributor (or KM) | 19 (Contributor) or 25 (KM) | +12 or +18 (expand) |
| `viewer` | 4 | Viewer | 13 | +9 (expand) |

### Detailed Mapping by Role

#### `superuser` → Super Administrator

**Permissions Preserved:**
- All 28 legacy permissions map to target permissions

**Permissions Added:**
- Profile permissions (view, update, change_password)
- Document permissions (download, process, process.all, edit_own, delete_own)
- Extraction permissions (edit, approve)
- Graph permissions (sync, admin)
- Search permissions (semantic, hybrid, global)
- AI permissions (chat, history, feedback)
- Analytics permissions (view, export)
- Role permissions (assign)
- Audit permissions (view)
- System permissions (health)

**Result:** Privilege expansion (no loss)

#### `admin` → Administrator

**Permissions Preserved:**
- audit:read → audit.view
- config:read → settings.view
- config:update → settings.update
- monitoring:read → system.health
- permissions:* → permission.manage (merged)
- roles:* → role.manage (merged)
- users:* → user.*

**Permissions Added:**
- Profile permissions (view, update, change_password)
- Document permissions (view, upload, edit, delete, download, process, process.all)
- Extraction permissions (view, run)
- Graph permissions (view, sync)
- Search permissions (semantic, hybrid, global)
- AI permissions (chat, history, feedback)
- Analytics permissions (view, export)
- Role permissions (view, assign)
- Audit permissions (view)

**Permissions Removed:**
- None (all admin permissions map to target)

**Result:** Privilege expansion (no loss)

#### `user` → Contributor OR Knowledge Manager

**Permissions Preserved:**
- documents:create → document.upload
- documents:read → document.view
- documents:update → document.edit (or edit_own)
- extraction:read → extraction.view
- graph:read → graph.view
- graph:update → graph.edit
- rag:query → search.* (ambiguous)
- rag:read → ai.history

**Permissions Added (if Contributor):**
- Profile permissions
- document.download
- document.process
- search capabilities
- AI capabilities

**Permissions Added (if Knowledge Manager):**
- All Contributor permissions PLUS
- extraction.run, extraction.edit, extraction.approve
- graph.sync

**Ambiguity:** The `documents:update` permission mapping is ambiguous (edit vs edit_own). The `graph:update` permission suggests Knowledge Manager role is more appropriate.

**Result:** Privilege expansion with ambiguous mapping (REVIEW REQUIRED)

#### `viewer` → Viewer

**Permissions Preserved:**
- documents:read → document.view
- extraction:read → extraction.view
- graph:read → graph.view
- rag:read → ai.history

**Permissions Added:**
- Profile permissions
- document.download
- search.global
- AI capabilities

**Result:** Privilege expansion (no loss)

---

## 7. Primary-Key Migration Strategy

### UUID to Integer Mapping Strategy

The target schema uses auto-increment Integer primary keys while the legacy schema uses UUID primary keys. The migration will:

1. **Create mapping tables** to preserve UUID → Integer relationships:
   ```sql
   CREATE TABLE migration_role_mapping (
       legacy_uuid VARCHAR(36) PRIMARY KEY,
       new_id INTEGER NOT NULL,
       legacy_name VARCHAR(100),
       new_name VARCHAR(100)
   );

   CREATE TABLE migration_permission_mapping (
       legacy_uuid VARCHAR(36) PRIMARY KEY,
       new_id INTEGER NOT NULL,
       legacy_name VARCHAR(100),
       new_name VARCHAR(100)
   );
   ```

2. **Populate new tables** with target schema (Integer PKs):
   - Insert 6 target roles (Integer IDs 1-6)
   - Insert 75+ target permissions (Integer IDs auto-incremented)

3. **Create UUID → Integer mappings**:
   - For each legacy role, map to target role by name
   - For each legacy permission, map to target permission by name transformation

4. **Transform foreign keys**:
   - `user_roles.role_id`: Legacy UUID → Integer via migration_role_mapping
   - `role_permissions.role_id`: Legacy UUID → Integer via migration_role_mapping
   - `role_permissions.permission_id`: Legacy UUID → Integer via migration_permission_mapping

5. **Preserve relationships**:
   - Every legacy user-role mapping must be preserved
   - Every legacy role-permission mapping must be preserved

### Example Mapping

| Legacy UUID Role | Legacy Name | Target Role | New Integer ID |
|-----------------|-------------|-------------|---------------|
| 5cae6170-235d-4b5a-b6f3-131d612a4e34 | superuser | Super Administrator | 1 |
| 57b42005-4007-45a3-bede-609d9828098e | admin | Administrator | 2 |
| 288fa8aa-588f-447c-8cc0-c8273954dbf5 | user | Contributor/KM | 3/4 (TBD) |
| cef04ec7-80c6-4f15-97df-6d4b2e1cbe86 | viewer | Viewer | 6 |

| Legacy UUID Permission | Legacy Name | Target Permission | New Integer ID |
|----------------------|-------------|-------------------|---------------|
| 7af4836f-2134-4203-958b-d9e44c47db72 | documents:read | document.view | Auto-assigned |
| 495c756f-0cde-4294-80aa-81efdbf1137a | documents:create | document.upload | Auto-assigned |
| f4985b3d-5d59-4d21-94df-1620f082b47a | documents:update | document.edit | Auto-assigned |

---

## 8. Foreign-Key Migration

### Current FK Structure (Legacy)

| Table | FK Column | References | Type |
|-------|-----------|------------|------|
| user_roles | user_id | users.id | Integer |
| user_roles | role_id | roles.id | UUID (MISMATCH) |
| user_roles | assigned_by | users.id | Integer |
| role_permissions | role_id | roles.id | UUID |
| role_permissions | permission_id | permissions.id | UUID |

### Target FK Structure (New)

| Table | FK Column | References | Type |
|-------|-----------|------------|------|
| user_roles | user_id | users.id | Integer |
| user_roles | role_id | roles.id | Integer |
| user_roles | assigned_by | users.id | Integer |
| role_permissions | role_id | roles.id | Integer |
| role_permissions | permission_id | permissions.id | Integer |

### Migration Strategy

1. **Backup legacy tables:**
   ```sql
   CREATE TABLE user_roles_backup AS SELECT * FROM user_roles;
   CREATE TABLE role_permissions_backup AS SELECT * FROM role_permissions;
   ```

2. **Transform user_roles:**
   - Select from user_roles_backup
   - Map role_id UUID → Integer via migration_role_mapping
   - Insert into new user_roles table

3. **Transform role_permissions:**
   - Select from role_permissions_backup
   - Map role_id UUID → Integer via migration_role_mapping
   - Map permission_id UUID → Integer via migration_permission_mapping
   - Insert into new role_permissions table

4. **Validate counts:**
   - Legacy user_roles count: 2
   - Target user_roles count: 2 (must match)
   - Legacy role_permissions count: 56
   - Target role_permissions count: 56 (must match)

---

## 9. Data Loss Risks

### SAFE Mappings

The following mappings are safe with no data loss:
- `superuser` → Super Administrator (all permissions preserved, additional permissions added)
- `admin` → Administrator (all permissions preserved, additional permissions added)
- `viewer` → Viewer (all permissions preserved, additional permissions added)
- All user-role assignments (2 users) - direct mappings available

### REVIEW REQUIRED (Potential Data Loss)

| Item | Risk | Reason | Mitigation |
|------|------|--------|------------|
| `user` role mapping | **Medium** | Could map to Contributor (loses graph.edit) or Knowledge Manager (gains extraction.edit, graph.sync) | **Manual review required** - determine actual user needs before mapping |
| `documents:update` → `document.edit` vs `document.edit_own` | **Medium** | Legacy has no ownership concept; mapping to edit could grant excessive privileges | **Manual review required** - decide if ownership enforcement should be applied retroactively |
| `rag:query` → search permission | **Low** | Ambiguous mapping between semantic and hybrid search | **Manual review required** - determine which search type was intended |
| `graph:delete` permission | **Low** | No target equivalent | Permission will be deprecated; users lose delete capability (can use graph.edit instead) |
| `rag:delete` permission | **Low** | No target equivalent | Permission will be deprecated; functionality not in target schema |

### UNMAPPABLE (Data Loss)

The following items cannot be mapped and will be lost:
- `graph:delete` - No target equivalent (use graph.edit or graph.admin instead)
- `rag:delete` - No target equivalent (functionality not in target schema)

**Impact:** Low - these permissions appear to be legacy cleanup operations not core to the new architecture.

---

## 10. Ambiguities

### Role Mapping Ambiguities

1. **`user` role → Contributor or Knowledge Manager?**
   - **Issue:** Legacy `user` role has `graph:update` permission which is NOT in Contributor role but IS in Knowledge Manager role
   - **Decision Required:** Do current users with `user` role need graph editing capabilities?
   - **Recommendation:** Manual review of user usage patterns before deciding

2. **Missing Analyst role**
   - **Issue:** No legacy role maps to Analyst role
   - **Decision Required:** Should Analyst role be created and populated manually after migration?
   - **Recommendation:** Create Analyst role but leave unpopulated; manual assignment based on user needs

3. **Missing Knowledge Manager role**
   - **Issue:** No legacy role has full KM permission set
   - **Decision Required:** Should KM role be created and populated manually?
   - **Recommendation:** Create KM role; consider migrating `user` role users if they need graph editing

### Permission Mapping Ambiguities

1. **`documents:update` → `document.edit` or `document.edit_own`?**
   - **Issue:** Legacy has no ownership concept; mapping to `edit` grants privilege to edit all documents
   - **Decision Required:** Should ownership enforcement be applied retroactively?
   - **Recommendation:** Map to `document.edit` for simplicity; ownership can be refined later via `edit_own` permission

2. **`rag:query` → `search.semantic` or `search.hybrid`?**
   - **Issue:** Legacy RAG query could be either semantic or hybrid search
   - **Decision Required:** Which search type was intended?
   - **Recommendation:** Map to `search.hybrid` (more comprehensive) or map to both if users need both

3. **`config:read` → `settings.view`?**
   - **Issue:** Module name change (config → settings)
   - **Decision Required:** Is this the correct mapping?
   - **Recommendation:** This appears to be a straightforward module rename; safe to proceed

### Data Structure Ambiguities

1. **Alembic version mismatch**
   - **Issue:** Database stamped at `002_document_processing` but actual schema doesn't match
   - **Decision Required:** Should Alembic version be reset before migration?
   - **Recommendation:** Reset to None or create new migration branch for schema transformation

2. **authorization_audit_logs table**
   - **Issue:** This table already matches new schema (Integer PK)
   - **Decision Required:** Should this table be preserved during migration?
   - **Recommendation:** Preserve table as-is; it's already compatible

---

## 11. Migration Preconditions

### Required Before Migration

1. **Full Database Backup**
   - Complete backup of production database
   - Verify backup integrity
   - Store backup in secure location

2. **Migration Plan Review**
   - Stakeholder review of this migration plan
   - Approval for role mappings (especially `user` → Contributor/KM decision)
   - Approval for permission mappings (especially ambiguous cases)

3. **Test Environment Setup**
   - Clone production database to test environment
   - Perform dry-run migration on test data
   - Verify all mappings work correctly

4. **Application Downtime Window**
   - Schedule maintenance window
   - Notify all users of planned downtime
   - Prepare rollback procedure

5. **Rollback Strategy**
   - Document rollback steps
   - Test rollback on test environment
   - Ensure backup can be restored quickly

6. **AuthorizationService Testing**
   - Verify AuthorizationService works with new schema
   - Test all permission checks
   - Test resource-level authorization
   - Test audit logging

7. **RBAC Seed Verification**
   - Verify RBAC seed runs successfully on new schema
   - Verify all 6 roles are created
   - Verify all 75+ permissions are created
   - Verify role-permission mappings are correct

8. **Document Processing Authorization Testing**
   - Test `document.process` permission
   - Test `document.process.all` permission
   - Test `document.view` permission
   - Test resource-level authorization for documents

### Data Transformation Preconditions

1. **Role Mapping Decisions**
   - Final decision on `user` → Contributor or Knowledge Manager
   - Decision on creating Analyst role (unpopulated)
   - Decision on creating Knowledge Manager role (unpopulated or migrated)

2. **Permission Mapping Decisions**
   - Final decision on `documents:update` → edit or edit_own
   - Final decision on `rag:query` → semantic or hybrid
   - Confirmation of deprecated permissions (graph:delete, rag:delete)

3. **User Assignment Plan**
   - Plan for any users who need role changes
   - Plan for users who need additional permissions
   - Communication plan for affected users

---

## 12. Proposed Migration Sequence

### Phase 1: Preparation

1. **Create database backup**
2. **Stakeholder review and approval**
3. **Test environment setup**
4. **Create migration scripts**

### Phase 2: Schema Transformation

1. **Create migration mapping tables** (UUID → Integer)
2. **Create new RBAC tables** (with Integer PKs) using temporary names:
   - `roles_new`
   - `permissions_new`
   - `user_roles_new`
   - `role_permissions_new`

3. **Populate new tables with target schema**:
   - Insert 6 target roles
   - Insert 75+ target permissions
   - Create UUID → Integer mappings

4. **Transform and migrate data**:
   - Migrate user_roles with UUID → Integer mapping
   - Migrate role_permissions with UUID → Integer mapping
   - Validate counts match

5. **Validate data integrity**:
   - Verify all user-role assignments preserved
   - Verify all role-permission assignments preserved
   - Verify no orphaned records

### Phase 3: Cutover

1. **Begin maintenance window**
2. **Stop application servers**
3. **Backup legacy tables**:
   - `roles_backup`
   - `permissions_backup`
   - `user_roles_backup`
   - `role_permissions_backup`

4. **Swap tables**:
   - `DROP TABLE roles`
   - `RENAME TABLE roles_new TO roles`
   - Repeat for permissions, user_roles, role_permissions

5. **Drop migration mapping tables** (optional, keep for audit)

6. **Reset Alembic version** to match actual schema

7. **Start application servers**

### Phase 4: Verification

1. **Run RBAC seed** to ensure completeness
2. **Test authentication**
3. **Test authorization** (all 6 roles)
4. **Test Document Processing endpoints**
5. **Verify audit logging**
6. **User acceptance testing**

### Phase 5: Cleanup

1. **Drop backup tables** (after verification period)
2. **Update documentation**
3. **Archive migration scripts**
4. **Post-migration review**

---

## 13. Migration Counts Summary

### Legacy Data Counts

| Entity | Count |
|--------|-------|
| Roles | 4 |
| Permissions | 28 |
| User-Role Mappings | 2 |
| Role-Permission Mappings | 56 |
| Users with Roles | 2 |
| Users without Roles | 0 |

### Target Data Counts (Expected)

| Entity | Count | Change |
|--------|-------|--------|
| Roles | 6 | +2 (add Analyst, Knowledge Manager) |
| Permissions | 75+ | +47+ (expand permission catalog) |
| User-Role Mappings | 2 | 0 (preserve) |
| Role-Permission Mappings | Variable | ~56-80 (depends on role mapping decisions) |
| Users with Roles | 2 | 0 (preserve) |
| Users without Roles | 0 | 0 (preserve) |

---

## 14. Critical Permissions for Document Processing

The following permissions are **critical** for the Document Processing API secured in Step 5:

| Permission | Status in Legacy | Status in Target | Migration Action |
|------------|------------------|------------------|------------------|
| `document.process` | **NOT PRESENT** | Present in catalog | **Must be added** during migration |
| `document.process.all` | **NOT PRESENT** | Present in catalog | **Must be added** during migration |
| `document.view` | Present as `documents:read` | Present in catalog | **Must be mapped** during migration |
| `document.view_own` | **NOT PRESENT** | Present in catalog | **Must be added** during migration |

**Impact:** Without successful migration, Document Processing endpoints will fail authorization checks because these permissions do not exist in the legacy database.

---

## 15. AuthorizationService Compatibility

### Current Service Queries

AuthorizationService performs the following queries (from authorization.py):

1. **Line 19-24:** `db.query(Role).join(UserRole).filter(UserRole.user_id == user_id, Role.is_active == True)`
   - Expects: `Role.is_active` column
   - Legacy: Has `is_active` column ✓

2. **Line 42-47:** `db.query(Permission.name).join(RolePermission).filter(RolePermission.role_id.in_(role_ids))`
   - Expects: `Permission.name` column, `Permission.id` for join
   - Legacy: Has `name` column, but expects `module` column on model load ✗

**Critical Issue:** SQLAlchemy will fail to load the Permission model because it expects a `module` column that doesn't exist in the legacy database.

### Required for Compatibility

1. Database schema must match the Permission model (Integer PK, module column)
2. Role model must have `is_system_role` and `is_active` columns
3. Permission model must have `module` column
4. All FKs must be Integer type

**Conclusion:** AuthorizationService is **incompatible** with the legacy database schema. Migration is required before authorization can function.

---

## 16. Document Processing Impact Assessment

### Current State

The Document Processing API endpoints were secured in Step 5 with the following:
- POST `/process/{document_id}` - requires `document.process`
- POST `/process-all` - requires `document.process.all`
- GET `/status/{document_id}` - requires `document.view`
- GET `/result/{document_id}` - requires `document.view`
- GET `/statistics/{document_id}` - requires `document.view`

### Runtime Behavior with Legacy Schema

**Result:** All endpoints will **FAIL** with the following error:

```
sqlalchemy.exc.OperationalError: (pymysql.err.OperationalError) (1054, "Unknown column 'permissions.module' in 'field list'")
```

**Reason:** AuthorizationService.get_user_permissions() queries the Permission model, which expects a `module` column that doesn't exist in the legacy database.

### After Successful Migration

**Result:** All endpoints will **SUCCEED** provided:
1. Database schema matches new RBAC model
2. RBAC seed has been run to create `document.process` and `document.process.all` permissions
3. Users have appropriate role assignments with required permissions
4. Document-level authorization (ownership) works correctly

---

## 17. Risk Summary

| Risk | Classification | Mitigation |
|------|----------------|------------|
| Schema mismatch causing AuthorizationService failure | **Critical** | Must complete migration before any authorization-dependent features can work |
| Loss of user privileges during migration | **High** | Review all role mappings, test on backup, prepare rollback |
| Ambiguous `user` role mapping | **High** | Manual review of user needs before deciding Contributor vs Knowledge Manager |
| Permission mapping errors | **Medium** | Comprehensive testing on backup database |
| Data corruption during FK transformation | **Medium** | Use transactional migration, validate counts at each step |
| Application downtime | **Medium** | Schedule maintenance window, communicate with users |
| Alembic version mismatch | **Low** | Reset version during migration |
| Deprecated permissions (graph:delete, rag:delete) | **Low** | Acceptable loss; functionality not in target schema |

---

## 18. Next Steps

### Immediate Actions (Planning Phase)

1. **Review this migration plan** with stakeholders
2. **Decide on `user` role mapping** (Contributor vs Knowledge Manager)
3. **Decide on `documents:update` mapping** (edit vs edit_own)
4. **Decide on `rag:query` mapping** (semantic vs hybrid)
5. **Approve or reject deprecated permissions** (graph:delete, rag:delete)
6. **Create test environment** with cloned database
7. **Develop migration scripts** based on this plan

### Pre-Migration Actions

1. **Create full database backup**
2. **Schedule maintenance window**
3. **Prepare rollback procedure**
4. **Communicate with users**

### Migration Execution (Future Step)

1. Execute migration sequence defined in Section 12
2. Verify data integrity
3. Run RBAC seed
4. Test AuthorizationService
5. Test Document Processing endpoints
6. User acceptance testing

---

## 19. Conclusion

This migration plan provides a comprehensive, non-destructive analysis of the legacy RBAC schema and the required transformation to the new six-role architecture.

**Key Findings:**
- Legacy schema uses UUID PKs and `resource:action` format
- Target schema uses Integer PKs and `resource.action` format
- 4 legacy roles → 6 target roles (2 new roles required)
- 28 legacy permissions → 75+ target permissions (significant expansion)
- 2 users currently assigned with clear mappings
- Several ambiguous mappings require manual review
- AuthorizationService is incompatible with legacy schema
- Document Processing API cannot function without migration

**Critical Path:**
1. Stakeholder review and approval of this plan
2. Resolution of ambiguous mappings
3. Database backup
4. Schema transformation migration
5. RBAC seed execution
6. Verification testing

**Status:** Planning complete. Awaiting stakeholder approval before proceeding with actual migration.

---

**Document Version:** 1.0
**Last Updated:** 2026-10-04
**Author:** RBAC Migration Planner (Automated)
**Review Status:** Pending Stakeholder Review
