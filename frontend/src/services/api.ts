export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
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
      const error = await response.json().catch(() => ({ detail: 'An error occurred' }));
      throw new Error(error.detail || `HTTP error ${response.status}`);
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
}

export const apiService = new ApiService(API_BASE_URL);
