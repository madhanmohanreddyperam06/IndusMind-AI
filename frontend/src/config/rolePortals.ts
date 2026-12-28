export type RoleName =
  | 'Super Administrator'
  | 'Administrator'
  | 'Knowledge Manager'
  | 'Analyst'
  | 'Contributor'
  | 'Viewer';

export type PortalSlug =
  | 'super-admin'
  | 'admin'
  | 'knowledge-manager'
  | 'analyst'
  | 'contributor'
  | 'viewer';

export interface RoleFeatureModule {
  id: string;
  title: string;
  description: string;
  path: string;
  actionLabel: string;
  requiredPermission?: string;
  anyPermission?: string[];
  badge: string;
}

export interface RoleInterlink {
  targetRole: RoleName;
  targetSlug: PortalSlug;
  direction: 'upstream' | 'downstream' | 'oversight';
  relation: string;
  description: string;
  sharedRoutePath: string;
  sharedRouteLabel: string;
  requiredPermission?: string;
}

export interface RolePortalConfig {
  code: string;
  slug: PortalSlug;
  roleName: RoleName;
  portalPath: `/portal/${PortalSlug}`;
  portalTitle: string;
  shortTitle: string;
  lifecycleStage: string;
  audience: string;
  tagline: string;
  scopes: string[];
  primaryActions: Array<{
    label: string;
    path: string;
    variant: 'primary' | 'secondary';
    requiredPermission?: string;
  }>;
  features: RoleFeatureModule[];
  interlinks: RoleInterlink[];
}

export const ROLE_PRECEDENCE: RoleName[] = [
  'Super Administrator',
  'Administrator',
  'Knowledge Manager',
  'Analyst',
  'Contributor',
  'Viewer',
];

export const ROLE_PORTALS: RolePortalConfig[] = [
  {
    code: '01',
    slug: 'super-admin',
    roleName: 'Super Administrator',
    portalPath: '/portal/super-admin',
    portalTitle: 'Platform Governance & Security Portal',
    shortTitle: 'Governance Portal',
    lifecycleStage: 'Platform Authority & Policy',
    audience: 'Security Architects & Platform Owners',
    tagline:
      'Complete architectural control across RBAC permission matrices, AI runtime configuration, infrastructure health, and every role workspace.',
    scopes: ['All 42 Permissions', 'RBAC Matrix', 'Runtime Config', 'Cross-Portal Control'],
    primaryActions: [
      { label: 'Role Matrix', path: '/admin/roles', variant: 'primary', requiredPermission: 'role.view' },
      { label: 'AI Runtime Settings', path: '/settings', variant: 'secondary', requiredPermission: 'settings.update' },
    ],
    features: [
      {
        id: 'roles',
        title: 'Role Permission Governance',
        description: 'Inspect and configure exact permission policies across all six enterprise roles.',
        path: '/admin/roles',
        actionLabel: 'Manage Roles',
        requiredPermission: 'role.view',
        badge: 'RBAC',
      },
      {
        id: 'permissions',
        title: 'Permission Catalog Registry',
        description: 'Audit all 42 system capabilities grouped by module and enforcement boundary.',
        path: '/admin/permissions',
        actionLabel: 'View Catalog',
        requiredPermission: 'permission.view',
        badge: 'Policy',
      },
      {
        id: 'audit',
        title: 'Security Audit Trail',
        description: 'Investigate ALLOW, DENY, authentication, and permission-mutation events.',
        path: '/admin/audit-logs',
        actionLabel: 'Inspect Audits',
        requiredPermission: 'audit.view',
        badge: 'Security',
      },
      {
        id: 'settings',
        title: 'AI Engine & Chunking Control',
        description: 'Govern active LLM providers, temperature, and vector indexing defaults.',
        path: '/settings',
        actionLabel: 'Configure Runtime',
        requiredPermission: 'settings.update',
        badge: 'Runtime',
      },
      {
        id: 'curation',
        title: 'Knowledge Curation Oversight',
        description: 'Review extracted industrial entities, approvals, and Neo4j topology integrity.',
        path: '/knowledge-curation',
        actionLabel: 'Open Curation',
        anyPermission: ['extraction.view', 'extraction.approve'],
        badge: 'Curation',
      },
      {
        id: 'ecosystem',
        title: '6-Role Portal Directory',
        description: 'Switch into any operational role portal to verify workflows end-to-end.',
        path: '/portals',
        actionLabel: 'Open Map',
        badge: 'Oversight',
      },
    ],
    interlinks: [
      {
        targetRole: 'Administrator',
        targetSlug: 'admin',
        direction: 'downstream',
        relation: 'Delegates operational execution',
        description: 'Grants operational admins user lifecycle, role assignment, and ingestion supervision without permission-schema mutation.',
        sharedRoutePath: '/admin/users',
        sharedRouteLabel: 'User Directory',
        requiredPermission: 'user.view',
      },
      {
        targetRole: 'Knowledge Manager',
        targetSlug: 'knowledge-manager',
        direction: 'oversight',
        relation: 'Governs graph & curation policy',
        description: 'Backs schema rules, Neo4j synchronization reliability, and extraction quality pipelines.',
        sharedRoutePath: '/knowledge-curation',
        sharedRouteLabel: 'Curation Workbench',
        requiredPermission: 'extraction.view',
      },
      {
        targetRole: 'Analyst',
        targetSlug: 'analyst',
        direction: 'oversight',
        relation: 'Configures retrieval & LLM runtime',
        description: 'Tunes active LLM provider, temperature, and chunking strategy powering Analyst search and exports.',
        sharedRoutePath: '/settings',
        sharedRouteLabel: 'AI Runtime',
        requiredPermission: 'settings.view',
      },
    ],
  },
  {
    code: '02',
    slug: 'admin',
    roleName: 'Administrator',
    portalPath: '/portal/admin',
    portalTitle: 'Operations & User Administration Portal',
    shortTitle: 'Operations Portal',
    lifecycleStage: 'Operations & Provisioning',
    audience: 'Workspace Operations & Fleet Administrators',
    tagline:
      'Onboard plant personnel, assign operational roles, orchestrate bulk document processing, and monitor runtime health.',
    scopes: ['User Provisioning', 'Bulk Processing', 'Audit Logs', 'Health Diagnostics'],
    primaryActions: [
      { label: 'User Directory', path: '/admin/users', variant: 'primary', requiredPermission: 'user.view' },
      { label: 'Ingestion Queue', path: '/documents', variant: 'secondary', requiredPermission: 'document.view' },
    ],
    features: [
      {
        id: 'users',
        title: 'User Accounts & Role Assignment',
        description: 'Provision users, activate or disable access, and assign departmental roles.',
        path: '/admin/users',
        actionLabel: 'Manage Users',
        requiredPermission: 'user.view',
        badge: 'Accounts',
      },
      {
        id: 'bulk-docs',
        title: 'Document Ingestion & Bulk Processing',
        description: 'Supervise uploaded manuals, run bulk extraction prep, and resolve failed pipelines.',
        path: '/documents',
        actionLabel: 'Open Documents',
        requiredPermission: 'document.view',
        badge: 'Pipelines',
      },
      {
        id: 'audit-review',
        title: 'Authorization Audit Monitoring',
        description: 'Track sign-ins, role assignments, and denied access attempts across teams.',
        path: '/admin/audit-logs',
        actionLabel: 'View Audit Feed',
        requiredPermission: 'audit.view',
        badge: 'Audit',
      },
      {
        id: 'reports',
        title: 'Maintenance & Compliance Exports',
        description: 'Access plant reliability and compliance compliance extractions with CSV/JSON export.',
        path: '/maintenance',
        actionLabel: 'Open Reports',
        requiredPermission: 'analytics.view',
        badge: 'Reports',
      },
      {
        id: 'runtime-read',
        title: 'System Health & Config Inspection',
        description: 'Verify database, vector index, and AI provider readiness (read-only configuration).',
        path: '/settings',
        actionLabel: 'Check Health',
        requiredPermission: 'settings.view',
        badge: 'Health',
      },
    ],
    interlinks: [
      {
        targetRole: 'Contributor',
        targetSlug: 'contributor',
        direction: 'upstream',
        relation: 'Receives field document uploads',
        description: 'Oversees and batch-processes engineering documents uploaded by Contributors across plant units.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'Document Queue',
        requiredPermission: 'document.view',
      },
      {
        targetRole: 'Knowledge Manager',
        targetSlug: 'knowledge-manager',
        direction: 'downstream',
        relation: 'Hands off processed corpus',
        description: 'Runs initial ingestion and passes processed text to Knowledge Managers for entity editing and graph curation.',
        sharedRoutePath: '/knowledge-curation',
        sharedRouteLabel: 'Extraction Queue',
        requiredPermission: 'extraction.view',
      },
      {
        targetRole: 'Super Administrator',
        targetSlug: 'super-admin',
        direction: 'upstream',
        relation: 'Escalates permission & runtime edits',
        description: 'Role permission templates and runtime AI settings changes escalate to Super Administrator.',
        sharedRoutePath: '/admin/roles',
        sharedRouteLabel: 'Role Definitions',
        requiredPermission: 'role.view',
      },
    ],
  },
  {
    code: '03',
    slug: 'knowledge-manager',
    roleName: 'Knowledge Manager',
    portalPath: '/portal/knowledge-manager',
    portalTitle: 'Knowledge Lifecycle & Graph Curation Portal',
    shortTitle: 'Curation Portal',
    lifecycleStage: 'Extraction & Graph Curation',
    audience: 'Knowledge Engineers & Reliability Taxonomists',
    tagline:
      'Extract industrial entities and failure relationships, verify low-confidence extractions, and synchronize Neo4j topology.',
    scopes: ['Entity Approval', 'Extraction Run', 'Graph Sync', 'Lifecycle Review'],
    primaryActions: [
      { label: 'Open Curation Workbench', path: '/knowledge-curation', variant: 'primary', requiredPermission: 'extraction.view' },
      { label: 'Explore Topology', path: '/knowledge-graph', variant: 'secondary', requiredPermission: 'graph.view' },
    ],
    features: [
      {
        id: 'curation-workbench',
        title: 'Extraction & Approval Queue',
        description: 'Inspect unextracted documents, edit mislabeled entities, and approve low-confidence extractions.',
        path: '/knowledge-curation',
        actionLabel: 'Review Queue',
        anyPermission: ['extraction.view', 'extraction.edit', 'extraction.approve'],
        badge: 'Exclusive',
      },
      {
        id: 'graph-sync',
        title: 'Knowledge Graph & Neo4j Sync',
        description: 'Explore equipment-failure-standard networks and synchronize curated facts into Neo4j.',
        path: '/knowledge-graph',
        actionLabel: 'Manage Graph',
        requiredPermission: 'graph.view',
        badge: 'Topology',
      },
      {
        id: 'doc-lifecycle',
        title: 'Document Processing & Tagging',
        description: 'Upload reference standards, refine metadata categories, and trigger bulk AI pipelines.',
        path: '/documents',
        actionLabel: 'Process Corpus',
        requiredPermission: 'document.view',
        badge: 'Corpus',
      },
      {
        id: 'hybrid-verify',
        title: 'Search Verification & Copilot',
        description: 'Validate curated graph entities directly against hybrid search and RAG Copilot answers.',
        path: '/search-workbench',
        actionLabel: 'Test Retrieval',
        requiredPermission: 'search.hybrid',
        badge: 'Validation',
      },
    ],
    interlinks: [
      {
        targetRole: 'Contributor',
        targetSlug: 'contributor',
        direction: 'upstream',
        relation: 'Curates raw uploads',
        description: 'Transforms SOPs and field reports submitted by Contributors into validated equipment entities.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'Submitted Files',
        requiredPermission: 'document.view',
      },
      {
        targetRole: 'Analyst',
        targetSlug: 'analyst',
        direction: 'downstream',
        relation: 'Publishes verified intelligence',
        description: 'Verified failure modes, standards, and graph links power Analyst maintenance & compliance dashboards.',
        sharedRoutePath: '/maintenance',
        sharedRouteLabel: 'Maintenance Intel',
        requiredPermission: 'analytics.view',
      },
      {
        targetRole: 'Viewer',
        targetSlug: 'viewer',
        direction: 'downstream',
        relation: 'Populates read-only knowledge graph',
        description: 'Synced entities and relationships populate the read-only topology explorer for Stakeholders.',
        sharedRoutePath: '/knowledge-graph',
        sharedRouteLabel: 'Graph Topology',
        requiredPermission: 'graph.view',
      },
    ],
  },
  {
    code: '04',
    slug: 'analyst',
    roleName: 'Analyst',
    portalPath: '/portal/analyst',
    portalTitle: 'Reliability Investigation & Analytics Portal',
    shortTitle: 'Analytics Portal',
    lifecycleStage: 'Investigation & Analytics',
    audience: 'Reliability Engineers & Compliance Analysts',
    tagline:
      'Execute hybrid multi-source search, trace failure root causes across Neo4j paths, and export structured compliance reports.',
    scopes: ['Hybrid Search', 'Maintenance Analytics', 'Compliance Export', 'Cited Copilot'],
    primaryActions: [
      { label: 'Hybrid Search Workbench', path: '/search-workbench', variant: 'primary', requiredPermission: 'search.hybrid' },
      { label: 'Maintenance Intelligence', path: '/maintenance', variant: 'secondary', requiredPermission: 'analytics.view' },
    ],
    features: [
      {
        id: 'hybrid-search',
        title: 'Hybrid Multi-Source Search',
        description: 'Combine dense vector, keyword, and graph traversal with industrial query expansion.',
        path: '/search-workbench',
        actionLabel: 'Launch Search',
        requiredPermission: 'search.hybrid',
        badge: 'Retrieval',
      },
      {
        id: 'maintenance',
        title: 'Maintenance & Failure Analytics',
        description: 'Filter extracted equipment failures, root causes, and inspections with CSV/JSON export.',
        path: '/maintenance',
        actionLabel: 'Inspect & Export',
        requiredPermission: 'analytics.view',
        badge: 'Exportable',
      },
      {
        id: 'compliance',
        title: 'Compliance & Risk Intelligence',
        description: 'Track extracted ISO/OSHA standards, regulatory directives, and audit readiness.',
        path: '/compliance',
        actionLabel: 'Review Standards',
        requiredPermission: 'analytics.view',
        badge: 'Exportable',
      },
      {
        id: 'graph-trace',
        title: 'Root-Cause Topology Explorer',
        description: 'Traverse equipment-to-cause relationships and inspect extraction evidence text.',
        path: '/knowledge-graph',
        actionLabel: 'Inspect Graph',
        requiredPermission: 'graph.view',
        badge: 'Graph',
      },
      {
        id: 'copilot-analysis',
        title: 'Cited Copilot Investigation',
        description: 'Synthesize cross-manual diagnostics with source document and page citations.',
        path: '/ai-copilot',
        actionLabel: 'Open Copilot',
        requiredPermission: 'ai.chat',
        badge: 'AI',
      },
    ],
    interlinks: [
      {
        targetRole: 'Knowledge Manager',
        targetSlug: 'knowledge-manager',
        direction: 'upstream',
        relation: 'Consumes validated entities',
        description: 'Analyzes equipment failures, root causes, and compliance standards approved by Knowledge Managers.',
        sharedRoutePath: '/knowledge-graph',
        sharedRouteLabel: 'Verified Graph',
        requiredPermission: 'graph.view',
      },
      {
        targetRole: 'Viewer',
        targetSlug: 'viewer',
        direction: 'downstream',
        relation: 'Shares exported executive findings',
        description: 'Produces verified analytical briefings, exported CSV/JSON tables, and cited AI Q&A outputs for Stakeholders.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'Source Manuals',
        requiredPermission: 'document.view',
      },
      {
        targetRole: 'Contributor',
        targetSlug: 'contributor',
        direction: 'upstream',
        relation: 'Requests field manuals & logs',
        description: 'Identifies documentation gaps where Field Contributors upload missing maintenance or inspection logs.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'Library Inventory',
        requiredPermission: 'document.view',
      },
    ],
  },
  {
    code: '05',
    slug: 'contributor',
    roleName: 'Contributor',
    portalPath: '/portal/contributor',
    portalTitle: 'Field Contribution & Ingestion Portal',
    shortTitle: 'Contributor Portal',
    lifecycleStage: 'Field Contribution',
    audience: 'Field Technicians, Plant Operators & Maintainers',
    tagline:
      'Upload field manuals, SOPs, and inspection logs, prepare your own files for AI indexing, and troubleshoot equipment via AI Copilot.',
    scopes: ['Upload Docs', 'Own Pipeline Prep', 'Field Search', 'AI Copilot'],
    primaryActions: [
      { label: '+ Upload Manual / Log', path: '/documents?upload=true', variant: 'primary', requiredPermission: 'document.upload' },
      { label: 'Field AI Copilot', path: '/ai-copilot', variant: 'secondary', requiredPermission: 'ai.chat' },
    ],
    features: [
      {
        id: 'my-uploads',
        title: 'My Uploads & Ownership Controls',
        description: 'Upload manuals and work orders, manage metadata on your uploads, and prepare them for AI search.',
        path: '/documents?scope=mine',
        actionLabel: 'Manage My Uploads',
        requiredPermission: 'document.view',
        badge: 'Owned',
      },
      {
        id: 'library-read',
        title: 'Plant Reference Library',
        description: 'Browse and download shared OEM manuals, SOPs, and engineering diagrams.',
        path: '/documents',
        actionLabel: 'Browse Library',
        requiredPermission: 'document.view',
        badge: 'Library',
      },
      {
        id: 'field-search',
        title: 'Hybrid Field Manual Search',
        description: 'Find exact operating tolerances, torque tables, and fault recovery steps fast.',
        path: '/search-workbench',
        actionLabel: 'Search Manuals',
        requiredPermission: 'search.hybrid',
        badge: 'Search',
      },
      {
        id: 'field-copilot',
        title: 'Field Troubleshooting Copilot',
        description: 'Ask natural-language equipment questions backed by live plant documentation.',
        path: '/ai-copilot',
        actionLabel: 'Ask Copilot',
        requiredPermission: 'ai.chat',
        badge: 'Copilot',
      },
    ],
    interlinks: [
      {
        targetRole: 'Knowledge Manager',
        targetSlug: 'knowledge-manager',
        direction: 'downstream',
        relation: 'Feeds document ingestion pipeline',
        description: 'Documents uploaded and AI-prepared here automatically enter the Knowledge Manager extraction & graph curation flow.',
        sharedRoutePath: '/documents?scope=mine',
        sharedRouteLabel: 'Prepared Uploads',
        requiredPermission: 'document.view',
      },
      {
        targetRole: 'Analyst',
        targetSlug: 'analyst',
        direction: 'downstream',
        relation: 'Supplies field evidence',
        description: 'Your inspection reports and SOP uploads surface in Analyst hybrid retrieval and maintenance analytics.',
        sharedRoutePath: '/search-workbench',
        sharedRouteLabel: 'Hybrid Search',
        requiredPermission: 'search.hybrid',
      },
      {
        targetRole: 'Administrator',
        targetSlug: 'admin',
        direction: 'upstream',
        relation: 'Provisioned & batch supported',
        description: 'Administrators monitor processing health and bulk-prepare backlogged field files.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'All Documents',
        requiredPermission: 'document.view',
      },
    ],
  },
  {
    code: '06',
    slug: 'viewer',
    roleName: 'Viewer',
    portalPath: '/portal/viewer',
    portalTitle: 'Stakeholder Knowledge Briefing Portal',
    shortTitle: 'Viewer Portal',
    lifecycleStage: 'Executive & Stakeholder Read-Only',
    audience: 'Plant Supervisors, Compliance Stakeholders & Auditors',
    tagline:
      'Read-only access to approved industrial documentation, connected knowledge graph views, semantic discovery, and AI summaries.',
    scopes: ['Read-Only Docs', 'Graph Explorer', 'Semantic Search', 'AI Briefing'],
    primaryActions: [
      { label: 'Ask AI Briefing', path: '/ai-copilot', variant: 'primary', requiredPermission: 'ai.chat' },
      { label: 'Semantic Lookup', path: '/search-workbench', variant: 'secondary', requiredPermission: 'search.semantic' },
    ],
    features: [
      {
        id: 'doc-reader',
        title: 'Approved Manuals & SOP Library',
        description: 'Inspect and download published manuals, inspection reports, and safety standards (read-only).',
        path: '/documents',
        actionLabel: 'Browse Library',
        requiredPermission: 'document.view',
        badge: 'Read-Only',
      },
      {
        id: 'graph-readonly',
        title: 'Connected Knowledge Topology',
        description: 'Explore visual dependencies across equipment, procedures, and compliance rules.',
        path: '/knowledge-graph',
        actionLabel: 'View Topology',
        requiredPermission: 'graph.view',
        badge: 'Read-Only',
      },
      {
        id: 'semantic-discover',
        title: 'Semantic Vector Discovery',
        description: 'Locate conceptually matching document sections across the indexed enterprise corpus.',
        path: '/search-workbench',
        actionLabel: 'Semantic Search',
        requiredPermission: 'search.semantic',
        badge: 'Discovery',
      },
      {
        id: 'copilot-brief',
        title: 'Executive AI Copilot & History',
        description: 'Query summarized industrial procedures and review saved briefing sessions.',
        path: '/ai-copilot',
        actionLabel: 'Start Briefing',
        requiredPermission: 'ai.chat',
        badge: 'AI',
      },
    ],
    interlinks: [
      {
        targetRole: 'Knowledge Manager',
        targetSlug: 'knowledge-manager',
        direction: 'upstream',
        relation: 'Reads curated graph topology',
        description: 'Knowledge Managers curate and validate the entities and relationships surfaced in your Graph view.',
        sharedRoutePath: '/knowledge-graph',
        sharedRouteLabel: 'Explore Graph',
        requiredPermission: 'graph.view',
      },
      {
        targetRole: 'Contributor',
        targetSlug: 'contributor',
        direction: 'upstream',
        relation: 'Reads published uploads',
        description: 'Viewers inspect and download finalized manuals and reports contributed by operational teams.',
        sharedRoutePath: '/documents',
        sharedRouteLabel: 'View Documents',
        requiredPermission: 'document.view',
      },
      {
        targetRole: 'Administrator',
        targetSlug: 'admin',
        direction: 'upstream',
        relation: 'Requests elevated role access',
        description: 'Contact an Administrator or Super Administrator if you need document upload, analytics export, or curation permissions.',
        sharedRoutePath: '/profile',
        sharedRouteLabel: 'My Account Roles',
        requiredPermission: 'profile.view',
      },
    ],
  },
];

export function getPortalBySlug(slug?: string | null): RolePortalConfig | undefined {
  if (!slug) return undefined;
  return ROLE_PORTALS.find((portal) => portal.slug === slug);
}

export function getPortalByRoleName(roleName?: string | null): RolePortalConfig | undefined {
  if (!roleName) return undefined;
  return ROLE_PORTALS.find((portal) => portal.roleName === roleName);
}

export function getPrimaryPortalForUser(
  roleNames: string[],
  isSuperuser = false
): RolePortalConfig {
  if (isSuperuser || roleNames.includes('Super Administrator')) {
    return ROLE_PORTALS[0];
  }
  for (const preferredRole of ROLE_PRECEDENCE) {
    if (roleNames.includes(preferredRole)) {
      const match = getPortalByRoleName(preferredRole);
      if (match) return match;
    }
  }
  return ROLE_PORTALS[ROLE_PORTALS.length - 1];
}

export function getAccessiblePortalsForUser(
  roleNames: string[],
  isSuperuser = false
): RolePortalConfig[] {
  if (isSuperuser || roleNames.includes('Super Administrator')) {
    return ROLE_PORTALS;
  }
  const matched = ROLE_PORTALS.filter((portal) => roleNames.includes(portal.roleName));
  return matched.length > 0 ? matched : [ROLE_PORTALS[ROLE_PORTALS.length - 1]];
}
