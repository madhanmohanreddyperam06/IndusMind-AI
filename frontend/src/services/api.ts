export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const API_BASE_URL = `${API_ORIGIN}/api/v1`;

export interface Role {
  id: number;
  name: string;
  description?: string;
  is_system_role?: boolean;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
  permissions?: Permission[];
  user_count?: number;
}

export interface Permission {
  id: number;
  name: string;
  module: string;
  description?: string;
  created_at?: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string;
  is_active: boolean;
  is_superuser: boolean;
  created_at: string;
  roles: Role[];
  permissions: string[];
}

export interface RegisterData {
  email: string;
  full_name: string;
  password: string;
  role_name?: string;
}

export interface SelectableRole {
  name: string;
  description: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user?: User;
}

export interface AuditLog {
  id: number;
  user_id?: number;
  permission?: string;
  action: string;
  resource_type?: string;
  resource_id?: string;
  result: string;
  reason?: string;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

class ApiService {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const token = localStorage.getItem('token');
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      if (response.status === 401 && token && !endpoint.startsWith('/auth/login')) {
        window.dispatchEvent(new Event('auth-expired'));
      }
      const error = await response.json().catch(() => ({ detail: 'An error occurred' }));
      throw new Error(error.detail || `HTTP error ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  async register(data: RegisterData): Promise<User> {
    return this.request<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(data: LoginData): Promise<AuthResponse> {
    const formData = new FormData();
    formData.append('username', data.email);
    formData.append('password', data.password);

    const response = await fetch(`${this.baseUrl}/auth/login`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Login failed' }));
      throw new Error(error.detail || 'Login failed');
    }

    return response.json();
  }

  async getCurrentUser(token?: string): Promise<User> {
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    return this.request<User>('/auth/me', { headers });
  }

  async getUsers(params?: { search?: string; role?: string; is_active?: boolean }): Promise<User[]> {
    const query = new URLSearchParams();
    if (params?.search) query.append('search', params.search);
    if (params?.role) query.append('role', params.role);
    if (params?.is_active !== undefined) query.append('is_active', String(params.is_active));
    return this.request<User[]>(`/users?${query.toString()}`);
  }

  async assignUserRoles(userId: number, roleIds: number[]): Promise<User> {
    return this.request<User>(`/users/${userId}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role_ids: roleIds }),
    });
  }

  async removeUserRole(userId: number, roleId: number): Promise<User> {
    return this.request<User>(`/users/${userId}/roles/${roleId}`, {
      method: 'DELETE',
    });
  }

  async toggleUserStatus(userId: number, isActive: boolean): Promise<User> {
    return this.request<User>(`/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  }

  async getRoles(): Promise<Role[]> {
    return this.request<Role[]>('/roles');
  }

  async getRole(roleId: number): Promise<Role> {
    return this.request<Role>(`/roles/${roleId}`);
  }

  async updateRolePermissions(roleId: number, permissionIds: number[]): Promise<Role> {
    return this.request<Role>(`/roles/${roleId}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permission_ids: permissionIds }),
    });
  }

  async getPermissions(module?: string): Promise<Permission[]> {
    const query = module ? `?module=${encodeURIComponent(module)}` : '';
    return this.request<Permission[]>(`/permissions${query}`);
  }

  async getAuditLogs(params?: { action?: string; result?: string }): Promise<AuditLog[]> {
    const query = new URLSearchParams();
    if (params?.action) query.append('action', params.action);
    if (params?.result) query.append('result', params.result);
    return this.request<AuditLog[]>(`/audit-logs?${query.toString()}`);
  }

  async updateProfile(full_name: string): Promise<User> {
    return this.request<User>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify({ full_name }),
    });
  }

  async changePassword(current_password: string, password: string): Promise<{ message: string }> {
    return this.request<{ message: string }>('/auth/me/password', {
      method: 'POST',
      body: JSON.stringify({ current_password, password }),
    });
  }

  async forgotPassword(email: string): Promise<{ message: string; delivery: 'email' | 'local' }> {
    return this.request<{ message: string; delivery: 'email' | 'local' }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    await this.request<void>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    });
  }

  async getAccessStatus(): Promise<{ registration: boolean; roles?: SelectableRole[] }> {
    return this.request<{ registration: boolean; roles?: SelectableRole[] }>('/workspace/access');
  }

  async prepareDocument(documentId: string, force = false): Promise<{
    processing: Record<string, unknown>;
    extraction?: Record<string, unknown>;
    vectors?: number;
    graph?: number;
    warnings: string[];
  }> {
    return this.request(`/workspace/prepare/${documentId}?force=${force}`, {
      method: 'POST',
    });
  }

  async getAnalytics(): Promise<{
    categories: Record<string, number>;
    statuses: Record<string, number>;
    entities: number;
    relationships: number;
    answers: number;
    failed_answers: number;
  }> {
    return this.request('/workspace/analytics');
  }

  async getRecords(
    report: 'maintenance' | 'compliance',
    params?: { q?: string; page?: number }
  ): Promise<{
    total: number;
    items: Array<{
      id: string;
      name: string;
      type: string;
      document: string;
      document_id: string;
      page: number | null;
      confidence: number;
      extracted: string;
    }>;
  }> {
    const query = new URLSearchParams();
    if (params?.q) query.append('q', params.q);
    if (params?.page) query.append('page', String(params.page));
    const qs = query.toString();
    return this.request(`/workspace/records/${report}${qs ? `?${qs}` : ''}`);
  }

  async getWorkspaceGraph(params?: { q?: string; document_id?: string }): Promise<{
    nodes: Array<{ id: string; name: string; type: string; document: string }>;
    edges: Array<{ from: string; to: string; type: string; evidence: string | null }>;
  }> {
    const query = new URLSearchParams();
    if (params?.q) query.append('q', params.q);
    if (params?.document_id) query.append('document_id', params.document_id);
    const qs = query.toString();
    return this.request(`/workspace/graph${qs ? `?${qs}` : ''}`);
  }

  async getWorkspaceHealth(): Promise<{ healthy: boolean }> {
    return this.request('/workspace/health');
  }

  async getRagHealth(): Promise<{
    status: string;
    providers: Record<string, boolean>;
    database: boolean;
    timestamp: string;
  }> {
    return this.request('/rag/health');
  }

  async getEmbeddingsHealth(): Promise<Record<string, unknown>> {
    return this.request('/embeddings/health');
  }

  async getGraphHealth(): Promise<Record<string, unknown>> {
    return this.request('/graph/health');
  }

  async syncGraphAll(): Promise<Record<string, unknown>> {
    return this.request('/graph/sync/all', { method: 'POST', body: JSON.stringify({}) });
  }

  async getRagConfig(): Promise<{
    llm_provider: 'openai' | 'gemini' | 'ollama' | 'mock';
    max_context_tokens: number;
    max_response_tokens: number;
    temperature: number;
    top_p: number;
    gemini_model: string;
    openai_model: string;
    ollama_model: string;
    embedding_model_name: string;
    default_chunk_size: number;
    default_chunk_overlap: number;
    default_chunking_strategy: string;
  }> {
    return this.request('/rag/config');
  }

  async getRagProviders(): Promise<Array<{
    name: string;
    type: string;
    available: boolean;
    model?: string;
    capabilities?: string[];
  }>> {
    return this.request('/rag/providers');
  }

  async updatePreferences(prefs: {
    llm_provider: 'openai' | 'gemini' | 'ollama';
    temperature: number;
    default_chunk_size: number;
    default_chunk_overlap: number;
  }): Promise<{ saved: boolean; config: Record<string, unknown> }> {
    return this.request('/workspace/preferences', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    });
  }

  async getConversations(): Promise<Array<{
    conversation_id: string;
    title: string | null;
    updated_at: string;
  }>> {
    return this.request('/rag/conversations');
  }

  async startConversation(title?: string): Promise<{
    conversation_id: string;
    title: string | null;
    status: string;
    created_at: string;
    updated_at: string;
  }> {
    return this.request('/rag/conversation/start', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  async getConversationMessages(conversationId: string): Promise<Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    metadata?: {
      citations?: Array<{
        document_id: string;
        chunk_id: string;
        confidence?: number;
        text?: string;
        page_number?: number;
      }>;
      confidence?: number;
      provider?: string;
    };
  }>> {
    return this.request(`/rag/conversation/${conversationId}/messages`);
  }

  async deleteConversation(conversationId: string): Promise<void> {
    return this.request<void>(`/rag/conversation/${conversationId}`, {
      method: 'DELETE',
    });
  }

  async createUser(data: RegisterData): Promise<User> {
    return this.request<User>('/users', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getPortals(): Promise<{
    primary_portal_path: string;
    primary_role: string;
    portals: PortalDescriptor[];
  }> {
    return this.request('/workspace/portals');
  }

  async getPortalSummary(): Promise<PortalSummaryResponse> {
    return this.request('/workspace/portal-summary');
  }

  async getCurationQueue(params?: {
    document_id?: string;
    only_needs_review?: boolean;
    limit?: number;
  }): Promise<{
    documents: CurationQueueDocument[];
    entities: CurationEntityItem[];
  }> {
    const query = new URLSearchParams();
    if (params?.document_id) query.append('document_id', params.document_id);
    if (params?.only_needs_review) query.append('only_needs_review', 'true');
    if (params?.limit) query.append('limit', String(params.limit));
    const qs = query.toString();
    return this.request(`/workspace/curation/queue${qs ? `?${qs}` : ''}`);
  }

  async updateCuratedEntity(
    entityId: string,
    payload: { name?: string; entity_type?: string; confidence_score?: number }
  ): Promise<CurationEntityItem> {
    return this.request(`/workspace/curation/entities/${entityId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async approveCuratedEntity(entityId: string): Promise<CurationEntityItem> {
    return this.request(`/workspace/curation/entities/${entityId}/approve`, {
      method: 'POST',
    });
  }

  async deleteCuratedEntity(entityId: string): Promise<{ deleted: string }> {
    return this.request(`/workspace/curation/entities/${entityId}`, {
      method: 'DELETE',
    });
  }

  async queryHybridRetrieval(payload: {
    query: string;
    top_k?: number;
    skip_expansion?: boolean;
  }): Promise<HybridRetrievalResponse> {
    return this.request('/retrieval/query', {
      method: 'POST',
      body: JSON.stringify({
        query: payload.query,
        skip_expansion: payload.skip_expansion ?? false,
        config: {
          vector_top_k: payload.top_k ?? 10,
          keyword_top_k: payload.top_k ?? 10,
          graph_node_limit: payload.top_k ?? 15,
        },
      }),
    });
  }

  async analyzeRetrievalQuery(query: string): Promise<{
    success: boolean;
    analysis: {
      original_query: string;
      question_type: string;
      intent: string;
      confidence: number;
      detected_entities: Array<{ entity_name: string; entity_type: string; confidence: number }>;
      detected_equipment: string[];
      keywords: string[];
    };
  }> {
    return this.request('/retrieval/analyze', {
      method: 'POST',
      body: JSON.stringify({ query }),
    });
  }

  async semanticSearchVectors(payload: {
    query: string;
    limit?: number;
  }): Promise<{
    query: string;
    total_results: number;
    duration_seconds: number;
    results: Array<{
      chunk_id: string;
      document_id: string;
      chunk_text: string;
      score: number;
      page_number?: number;
      section_title?: string;
      document_type?: string;
      metadata?: Record<string, unknown>;
    }>;
  }> {
    return this.request('/embeddings/search', {
      method: 'POST',
      body: JSON.stringify({
        query: payload.query,
        limit: payload.limit ?? 10,
      }),
    });
  }

  async processAllDocuments(forceReprocess = false): Promise<Record<string, unknown>> {
    return this.request('/document-processing/process-all', {
      method: 'POST',
      body: JSON.stringify({ force_reprocess: forceReprocess }),
    });
  }

  async streamRagAnswer(
    payload: {
      question: string;
      conversation_id?: string;
      provider?: string;
      temperature?: number;
    },
    onEvent: (event: {
      chunk?: string;
      is_final?: boolean;
      done?: boolean;
      answer?: string;
      error?: string;
      provider?: string;
      confidence?: number;
      citations?: Array<{
        document_id: string;
        chunk_id: string;
        confidence?: number;
        text?: string;
        page_number?: number;
      }>;
    }) => void,
    signal?: AbortSignal
  ): Promise<void> {
    const token = localStorage.getItem('token');
    const response = await fetch(`${this.baseUrl}/rag/generate/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      if (response.status === 401 && token) {
        window.dispatchEvent(new Event('auth-expired'));
      }
      const err = await response.json().catch(() => ({ detail: 'Stream request failed' }));
      throw new Error(err.detail || `HTTP error ${response.status}`);
    }

    if (!response.body) {
      throw new Error('Streaming response body unavailable');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    let reading = true;
    while (reading) {
      const { value, done } = await reader.read();
      if (done) {
        reading = false;
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        const lines = block.split('\n');
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const raw = line.slice(6).trim();
            if (raw) {
              onEvent(JSON.parse(raw));
            }
          }
        }
      }
    }
  }
}

export interface PortalDescriptor {
  role_name: string;
  description: string;
  user_count: number;
  permission_count: number;
  permissions: string[];
  assigned: boolean;
  accessible: boolean;
  code: string;
  slug: string;
  portal_path: string;
  portal_title: string;
  short_title: string;
  lifecycle_stage: string;
  upstream_roles: string[];
  downstream_roles: string[];
}

export interface PortalSummaryResponse {
  user: {
    id: number;
    full_name: string;
    email: string;
    is_superuser: boolean;
  };
  roles: string[];
  permissions: string[];
  primary_portal: PortalDescriptor;
  accessible_portals: PortalDescriptor[];
  documents?: {
    total: number;
    completed: number;
    pending: number;
    failed: number;
    my_total: number;
    my_completed: number;
    my_pending: number;
    categories: Record<string, number>;
    statuses: Record<string, number>;
    recent: Array<{
      id: string;
      name: string;
      category: string;
      status: string;
      uploaded_by: string | null;
      is_owner: boolean;
      uploaded_at: string | null;
    }>;
  };
  knowledge?: {
    entities: number;
    relationships: number;
    low_confidence_entities: number;
    approved_entities: number;
    unextracted_documents: number;
    maintenance_records: number;
    compliance_records: number;
    answers: number;
    failed_answers: number;
  };
  administration?: {
    users?: {
      total: number;
      active: number;
      disabled: number;
    };
    roles?: Array<{
      id: number;
      name: string;
      user_count: number;
      permission_count: number;
    }>;
    permission_count?: number;
    recent_audit_logs?: Array<{
      id: number;
      user_id?: number;
      action: string;
      permission?: string;
      result: string;
      reason?: string;
      created_at?: string;
    }>;
    denied_audit_count?: number;
    db_healthy?: boolean;
  };
}

export interface CurationQueueDocument {
  document_id: string;
  document_name: string;
  document_category: string;
  processing_status: string;
  uploaded_by: string | null;
  uploaded_at: string | null;
  entity_count: number;
  relationship_count: number;
  low_confidence_count: number;
  approved_count: number;
  needs_extraction: boolean;
}

export interface CurationEntityItem {
  entity_id: string;
  name: string;
  normalized_name: string;
  entity_type: string;
  confidence_score: number;
  document_id: string;
  document_name: string;
  page_number: number | null;
  approved: boolean;
  approved_at: string | null;
  updated_at: string | null;
}

export interface HybridRetrievalItem {
  evidence_id: string;
  evidence_type: string;
  source: string;
  score: number;
  confidence?: number;
  content?: string;
  chunk_text?: string;
  document_id?: string;
  chunk_id?: string;
  entity_id?: string;
  relationship_id?: string;
  graph_node_id?: string;
  metadata?: Record<string, unknown>;
}

export interface HybridRetrievalResponse {
  query: string;
  status: string;
  success: boolean;
  error_message?: string;
  total_retrieval_time_ms: number;
  merged_evidence: HybridRetrievalItem[];
  query_analysis?: {
    intent: string;
    question_type: string;
    detected_entities: Array<{ entity_name: string; entity_type: string }>;
    keywords: string[];
  };
  query_expansion?: {
    expanded_query: string;
    expanded_terms: Array<{ original_term: string; expanded_term: string }>;
  };
}

export const apiService = new ApiService(API_BASE_URL);
