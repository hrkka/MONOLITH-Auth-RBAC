export const PERMISSION_CATALOG = [
  {
    key: 'users:read',
    label: 'View Users',
    description: 'Browse the user directory, profiles, and search filters.',
    category: 'Directory',
  },
  {
    key: 'users:create',
    label: 'Create Users',
    description: 'Invite and provision new user accounts in the workspace.',
    category: 'Directory',
  },
  {
    key: 'users:update',
    label: 'Edit Users',
    description: 'Update user details, departments, and active/inactive status.',
    category: 'Directory',
  },
  {
    key: 'users:delete',
    label: 'Delete Users',
    description: 'Permanently remove user accounts from the system.',
    category: 'Directory',
  },
  {
    key: 'roles:read',
    label: 'View Roles',
    description: 'Inspect role definitions and the RBAC permission matrix.',
    category: 'Access Control',
  },
  {
    key: 'roles:manage',
    label: 'Manage Roles',
    description: 'Modify role permissions and assign elevated access levels.',
    category: 'Access Control',
  },
  {
    key: 'audit:read',
    label: 'View Audit Log',
    description: 'Inspect authentication events, role updates, and denied attempts.',
    category: 'Security',
  },
];

export const VALID_PERMISSIONS = new Set(PERMISSION_CATALOG.map((p) => p.key));

export const DEFAULT_ROLES = [
  {
    name: 'admin',
    label: 'Admin',
    description: 'Full system control over users, role permissions, and security audit logs.',
    level: 3,
    permissions: [
      'users:read',
      'users:create',
      'users:update',
      'users:delete',
      'roles:read',
      'roles:manage',
      'audit:read',
    ],
  },
  {
    name: 'manager',
    label: 'Manager',
    description: 'Can onboard and manage non-admin team members and inspect workspace activity.',
    level: 2,
    permissions: ['users:read', 'users:create', 'users:update', 'roles:read', 'audit:read'],
  },
  {
    name: 'member',
    label: 'Member',
    description: 'Read-only access to the team directory and role structure.',
    level: 1,
    permissions: ['users:read', 'roles:read'],
  },
];
