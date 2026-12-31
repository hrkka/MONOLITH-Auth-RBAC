import type {
  AuditLogEntry,
  DashboardSummary,
  PermissionItem,
  RoleDefinition,
  RoleName,
  User,
  UserStatus,
} from './types';

const TOKEN_KEY = 'monolith_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed', response.status);
  }
  return data as T;
}

export const api = {
  login(email: string, password: string) {
    return request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  register(payload: {
    fullName: string;
    email: string;
    password: string;
    jobTitle?: string;
    department?: string;
  }) {
    return request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<{ user: User }>('/auth/me');
  },

  listUsers(filters: {
    search?: string;
    role?: string;
    status?: string;
    department?: string;
  }) {
    const params = new URLSearchParams();
    if (filters.search) params.set('search', filters.search);
    if (filters.role && filters.role !== 'all') params.set('role', filters.role);
    if (filters.status && filters.status !== 'all') params.set('status', filters.status);
    if (filters.department && filters.department !== 'all') {
      params.set('department', filters.department);
    }
    const qs = params.toString();
    return request<{ users: User[]; departments: string[] }>(`/users${qs ? `?${qs}` : ''}`);
  },

  createUser(payload: {
    fullName: string;
    email: string;
    password: string;
    role: RoleName;
    jobTitle: string;
    department: string;
    phone: string;
    status: UserStatus;
  }) {
    return request<{ user: User }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    id: number,
    payload: Partial<{
      fullName: string;
      role: RoleName;
      jobTitle: string;
      department: string;
      phone: string;
      status: UserStatus;
    }>
  ) {
    return request<{ user: User }>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteUser(id: number) {
    return request<{ deletedId: number }>(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  listRoles() {
    return request<{ roles: RoleDefinition[]; permissionCatalog: PermissionItem[] }>('/roles');
  },

  updateRolePermissions(name: RoleName, permissions: string[]) {
    return request<{ role: RoleDefinition }>(`/roles/${name}`, {
      method: 'PATCH',
      body: JSON.stringify({ permissions }),
    });
  },

  listAuditLogs() {
    return request<{ logs: AuditLogEntry[] }>('/audit');
  },

  getSummary() {
    return request<{ summary: DashboardSummary }>('/audit/summary');
  },
};
