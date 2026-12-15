"""RBAC Migration Configuration.

This file contains the explicit migration decisions that must be approved
before the RBAC migration can execute. These decisions resolve the ambiguities
identified in the migration plan.

IMPORTANT: These decisions must be reviewed and approved before running the migration.
"""


LEGACY_USER_ROLE_TARGET = "contributor"


DOCUMENTS_UPDATE_TARGET = "edit_own"

RAG_QUERY_TARGET = "hybrid"


DEPRECATED_PERMISSIONS = [
    "graph:delete",
    "rag:delete",
]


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
