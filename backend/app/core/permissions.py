"""Permission catalog and role-to-permission mapping for IndusMind AI."""
from typing import Dict, List, TypedDict


class PermissionMeta(TypedDict):
    module: str
    description: str


PERMISSIONS_CATALOG: Dict[str, PermissionMeta] = {
    # Profile
    "profile.view": {"module": "profile", "description": "View user profile"},
    "profile.update": {"module": "profile", "description": "Update user profile"},
    "profile.change_password": {"module": "profile", "description": "Change account password"},

    # Documents
    "document.view": {"module": "document", "description": "View documents"},
    "document.upload": {"module": "document", "description": "Upload new documents"},
    "document.edit": {"module": "document", "description": "Edit any document metadata"},
    "document.edit_own": {"module": "document", "description": "Edit own document metadata"},
    "document.delete": {"module": "document", "description": "Delete any document"},
    "document.delete_own": {"module": "document", "description": "Delete own documents"},
    "document.download": {"module": "document", "description": "Download document files"},
    "document.process": {"module": "document", "description": "Trigger or manage document processing"},
    "document.process.all": {"module": "document", "description": "Bulk process all eligible documents"},

    # Knowledge Extraction
    "extraction.view": {"module": "extraction", "description": "View knowledge extraction results"},
    "extraction.run": {"module": "extraction", "description": "Run knowledge extraction pipelines"},
    "extraction.edit": {"module": "extraction", "description": "Edit extracted entities and relationships"},
    "extraction.approve": {"module": "extraction", "description": "Approve extracted entities and relationships"},

    # Knowledge Graph
    "graph.view": {"module": "graph", "description": "View knowledge graph visualization and nodes"},
    "graph.edit": {"module": "graph", "description": "Edit graph entities and relationships"},
    "graph.sync": {"module": "graph", "description": "Synchronize knowledge graph with extraction DB"},
    "graph.admin": {"module": "graph", "description": "Perform administrative operations on graph DB"},

    # Search
    "search.semantic": {"module": "search", "description": "Perform vector semantic search"},
    "search.hybrid": {"module": "search", "description": "Perform hybrid dense+sparse search"},
    "search.global": {"module": "search", "description": "Perform global search across knowledge base"},

    # AI
    "ai.chat": {"module": "ai", "description": "Interact with AI Copilot chat"},
    "ai.history": {"module": "ai", "description": "View AI conversation history"},
    "ai.feedback": {"module": "ai", "description": "Provide feedback on AI responses"},

    # Analytics
    "analytics.view": {"module": "analytics", "description": "View platform and usage analytics"},
    "analytics.export": {"module": "analytics", "description": "Export analytics reports"},

    # Users
    "user.view": {"module": "user", "description": "View registered users"},
    "user.create": {"module": "user", "description": "Create new users"},
    "user.update": {"module": "user", "description": "Update user details"},
    "user.disable": {"module": "user", "description": "Enable or disable user accounts"},
    "user.delete": {"module": "user", "description": "Delete user accounts"},

    # Roles
    "role.view": {"module": "role", "description": "View system roles"},
    "role.assign": {"module": "role", "description": "Assign or revoke roles from users"},
    "role.manage": {"module": "role", "description": "Manage roles and role definitions"},

    # Permissions
    "permission.view": {"module": "permission", "description": "View system permissions"},
    "permission.manage": {"module": "permission", "description": "Manage permission assignments"},

    # Audit
    "audit.view": {"module": "audit", "description": "View authorization and security audit logs"},

    # System
    "system.health": {"module": "system", "description": "View system health and service status"},
    "settings.view": {"module": "settings", "description": "View system settings"},
    "settings.update": {"module": "settings", "description": "Update system settings"},
}

# The 6 Primary Production Roles
ROLE_SUPER_ADMINISTRATOR = "Super Administrator"
ROLE_ADMINISTRATOR = "Administrator"
ROLE_KNOWLEDGE_MANAGER = "Knowledge Manager"
ROLE_ANALYST = "Analyst"
ROLE_CONTRIBUTOR = "Contributor"
ROLE_VIEWER = "Viewer"

PRIMARY_ROLES = [
    ROLE_SUPER_ADMINISTRATOR,
    ROLE_ADMINISTRATOR,
    ROLE_KNOWLEDGE_MANAGER,
    ROLE_ANALYST,
    ROLE_CONTRIBUTOR,
    ROLE_VIEWER,
]

ROLE_DESCRIPTIONS = {
    ROLE_SUPER_ADMINISTRATOR: "Highest-privilege platform administrator with complete control over the IndusMind AI platform.",
    ROLE_ADMINISTRATOR: "Operational administrator responsible for managing users, documents, platform operations, and system monitoring.",
    ROLE_KNOWLEDGE_MANAGER: "Responsible for managing the industrial knowledge lifecycle, entity/relationship validations, and knowledge graph.",
    ROLE_ANALYST: "Knowledge consumer who uses the platform for analysis, investigation, search, and decision support.",
    ROLE_CONTRIBUTOR: "Operational user who contributes documents and uses the knowledge platform.",
    ROLE_VIEWER: "Read-only platform user suitable for managers, stakeholders, and general viewers.",
}

ROLE_PERMISSIONS_MAPPING: Dict[str, List[str]] = {
    ROLE_SUPER_ADMINISTRATOR: list(PERMISSIONS_CATALOG.keys()),  # Full platform access (*)

    ROLE_ADMINISTRATOR: [
        "profile.view",
        "profile.update",
        "profile.change_password",
        "document.view",
        "document.upload",
        "document.edit",
        "document.delete",
        "document.download",
        "document.process",
        "document.process.all",
        "extraction.view",
        "extraction.run",
        "graph.view",
        "graph.sync",
        "search.semantic",
        "search.hybrid",
        "search.global",
        "ai.chat",
        "ai.history",
        "ai.feedback",
        "analytics.view",
        "analytics.export",
        "user.view",
        "user.create",
        "user.update",
        "user.disable",
        "user.delete",
        "role.view",
        "role.assign",
        "audit.view",
        "system.health",
        "settings.view",
    ],

    ROLE_KNOWLEDGE_MANAGER: [
        "profile.view",
        "profile.update",
        "profile.change_password",
        "document.view",
        "document.upload",
        "document.edit",
        "document.download",
        "document.process",
        "document.process.all",
        "extraction.view",
        "extraction.run",
        "extraction.edit",
        "extraction.approve",
        "graph.view",
        "graph.edit",
        "graph.sync",
        "search.semantic",
        "search.hybrid",
        "search.global",
        "ai.chat",
        "ai.history",
        "ai.feedback",
        "analytics.view",
    ],

    ROLE_ANALYST: [
        "profile.view",
        "profile.update",
        "profile.change_password",
        "document.view",
        "document.download",
        "graph.view",
        "search.semantic",
        "search.hybrid",
        "search.global",
        "ai.chat",
        "ai.history",
        "ai.feedback",
        "analytics.view",
        "analytics.export",
    ],

    ROLE_CONTRIBUTOR: [
        "profile.view",
        "profile.update",
        "profile.change_password",
        "document.view",
        "document.upload",
        "document.edit_own",
        "document.delete_own",
        "document.download",
        "document.process",
        "search.semantic",
        "search.hybrid",
        "search.global",
        "ai.chat",
        "ai.history",
        "ai.feedback",
    ],

    ROLE_VIEWER: [
        "profile.view",
        "profile.update",
        "profile.change_password",
        "document.view",
        "document.download",
        "graph.view",
        "search.semantic",
        "search.global",
        "ai.chat",
        "ai.history",
        "ai.feedback",
    ],
}
