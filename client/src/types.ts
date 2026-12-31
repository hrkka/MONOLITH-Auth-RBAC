export type RoleName = 'admin' | 'manager' | 'member';
export type UserStatus = 'active' | 'inactive';

export interface User {
  id: number;
  fullName: string;
  email: string;
  role: RoleName;
  jobTitle: string;
  department: string;
  phone: string;
  status: UserStatus;
  joinedAt: string;
  createdAt: string;
  permissions: string[];
}

export interface RoleDefinition {
  name: RoleName;
  label: string;
  description: string;
  level: number;
  permissions: string[];
  userCount: number;
}

export interface PermissionItem {
  key: string;
  label: string;
  description: string;
  category: string;
}

export interface AuditLogEntry {
  id: number;
  actorId: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  target: string;
  details: string;
  status: 'success' | 'denied';
  createdAt: string;
}

export interface DashboardSummary {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  deniedEvents: number;
  roleBreakdown: { role: RoleName; count: number }[];
}
