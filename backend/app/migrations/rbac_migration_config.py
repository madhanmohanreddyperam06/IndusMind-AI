"""RBAC Migration Configuration.

This file contains the explicit migration decisions that must be approved
before the RBAC migration can execute. These decisions resolve the ambiguities
identified in the migration plan.

IMPORTANT: These decisions must be reviewed and approved before running the migration.
"""

# ============================================================================
# ROLE MAPPING DECISIONS
# ============================================================================

# Legacy role mapping: 'user' → Contributor or Knowledge Manager
# The legacy 'user' role has graph.update capability which is NOT in Contributor
# but IS in Knowledge Manager.
#
# Options:
#   "contributor" - Map to Contributor (loses graph.edit privilege)
#   "knowledge_manager" - Map to Knowledge Manager (gains extraction/graph privileges)
#
# REQUIRED: Set one of these to True before migration
LEGACY_USER_ROLE_TARGET = None  # Must be "contributor" or "knowledge_manager"

# ============================================================================
# PERMISSION MAPPING DECISIONS
# ============================================================================

# Legacy permission mapping: documents:update → document.edit or document.edit_own
# Legacy has no ownership concept; mapping to edit grants privilege to edit all documents.
#
# Options:
#   "edit" - Map to document.edit (all documents)
#   "edit_own" - Map to document.edit_own (own documents only)
#
# REQUIRED: Set one of these to True before migration
DOCUMENTS_UPDATE_TARGET = None  # Must be "edit" or "edit_own"

# Legacy permission mapping: rag:query → search.semantic or search.hybrid
# Legacy RAG query could be either semantic or hybrid search.
#
# Options:
#   "semantic" - Map to search.semantic (vector search only)
#   "hybrid" - Map to search.hybrid (vector + keyword search)
#
# REQUIRED: Set one of these to True before migration
RAG_QUERY_TARGET = None  # Must be "semantic" or "hybrid"

# ============================================================================
# DEPRECATED PERMISSIONS
# ============================================================================

# These permissions have no target equivalent and will be deprecated.
# No configuration needed - they will be silently deprecated as per migration plan.
DEPRECATED_PERMISSIONS = [
    "graph:delete",
    "rag:delete",
]

# ============================================================================
# VALIDATION
# ============================================================================

def validate_config() -> tuple[bool, list[str]]:
    """Validate that all required migration decisions have been made.

    Returns:
        Tuple of (is_valid, list_of_errors)
    """
    errors = []

    if LEGACY_USER_ROLE_TARGET not in ["contributor", "knowledge_manager"]:
        errors.append(
            "LEGACY_USER_ROLE_TARGET must be set to 'contributor' or 'knowledge_manager'"
        )

    if DOCUMENTS_UPDATE_TARGET not in ["edit", "edit_own"]:
        errors.append(
            "DOCUMENTS_UPDATE_TARGET must be set to 'edit' or 'edit_own'"
        )

    if RAG_QUERY_TARGET not in ["semantic", "hybrid"]:
        errors.append(
            "RAG_QUERY_TARGET must be set to 'semantic' or 'hybrid'"
        )

    return len(errors) == 0, errors


def get_migration_decisions() -> dict:
    """Get all migration decisions as a dictionary for logging.

    Returns:
        Dictionary of migration decisions
    """
    is_valid, errors = validate_config()

    return {
        "is_valid": is_valid,
        "errors": errors,
        "decisions": {
            "legacy_user_role_target": LEGACY_USER_ROLE_TARGET,
            "documents_update_target": DOCUMENTS_UPDATE_TARGET,
            "rag_query_target": RAG_QUERY_TARGET,
            "deprecated_permissions": DEPRECATED_PERMISSIONS,
        }
    }
