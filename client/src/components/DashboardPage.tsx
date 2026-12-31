import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Edit3,
  LayoutGrid,
  List,
  Lock,
  LogOut,
  Mail,
  MoreVertical,
  Phone,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { api, ApiError } from '../api';
import type {
  AuditLogEntry,
  DashboardSummary,
  PermissionItem,
  RoleDefinition,
  RoleName,
  User,
  UserStatus,
} from '../types';
import type { ResolvedScheme } from '../hooks/useColorScheme';
import { ThemeToggle } from './ThemeToggle';
import { UserModal } from './UserModal';
import { ConfirmDialog } from './ConfirmDialog';
import { RolesView } from './RolesView';
import { AuditView } from './AuditView';

type TabKey = 'users' | 'overview' | 'roles' | 'audit';

interface DashboardPageProps {
  currentUser: User;
  scheme: ResolvedScheme;
  onToggleScheme: () => void;
  onRefreshMe: () => Promise<void>;
  onLogout: () => void;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatDate(isoDate: string) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

const ROLE_LEVEL: Record<RoleName, number> = {
  admin: 3,
  manager: 2,
  member: 1,
};

export function DashboardPage({
  currentUser,
  scheme,
  onToggleScheme,
  onRefreshMe,
  onLogout,
}: DashboardPageProps) {
  const [tab, setTab] = useState<TabKey>('users');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingPermKey, setUpdatingPermKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const perms = new Set(currentUser.permissions);
  const canCreate = perms.has('users:create');
  const canUpdate = perms.has('users:update');
  const canDelete = perms.has('users:delete');
  const canManageRoles = perms.has('roles:manage');
  const canReadAudit = perms.has('audit:read');

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await api.listUsers({
        search,
        role: roleFilter,
        status: statusFilter,
        department: deptFilter,
      });
      setUsers(data.users);
      setDepartments(data.departments);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onLogout();
      }
    } finally {
      setLoadingUsers(false);
    }
  }, [search, roleFilter, statusFilter, deptFilter, onLogout]);

  const fetchMeta = useCallback(async () => {
    try {
      const [rolesRes, summaryRes] = await Promise.all([api.listRoles(), api.getSummary()]);
      setRoles(rolesRes.roles);
      setPermissionCatalog(rolesRes.permissionCatalog);
      setSummary(summaryRes.summary);
    } catch {
      // Ignore if restricted
    }

    if (canReadAudit) {
      try {
        const auditRes = await api.listAuditLogs();
        setAuditLogs(auditRes.logs);
      } catch {
        // Ignore if revoked
      }
    }
  }, [canReadAudit]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener('click', closeMenu);
    return () => window.removeEventListener('click', closeMenu);
  }, []);

  async function handleSaveUser(data: {
    fullName: string;
    email: string;
    password?: string;
    role: RoleName;
    jobTitle: string;
    department: string;
    phone: string;
    status: UserStatus;
  }) {
    if (editingUser) {
      await api.updateUser(editingUser.id, {
        fullName: data.fullName,
        role: data.role,
        jobTitle: data.jobTitle,
        department: data.department,
        phone: data.phone,
        status: data.status,
      });
      showToast(`Updated ${data.fullName}`);
    } else {
      await api.createUser({
        fullName: data.fullName,
        email: data.email,
        password: data.password || '',
        role: data.role,
        jobTitle: data.jobTitle,
        department: data.department,
        phone: data.phone,
        status: data.status,
      });
      showToast(`Created account for ${data.fullName}`);
    }
    await Promise.all([fetchUsers(), fetchMeta(), onRefreshMe()]);
  }

  async function handleToggleUserStatus(user: User) {
    const nextStatus: UserStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await api.updateUser(user.id, { status: nextStatus });
      showToast(`${user.fullName} marked as ${nextStatus}`);
      await Promise.all([fetchUsers(), fetchMeta()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update status');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingUser) return;
    setDeleteLoading(true);
    try {
      await api.deleteUser(deletingUser.id);
      showToast(`Deleted ${deletingUser.fullName}`);
      setDeletingUser(null);
      await Promise.all([fetchUsers(), fetchMeta()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete user');
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleToggleRolePermission(
    roleName: RoleName,
    permKey: string,
    nextPermissions: string[]
  ) {
    const key = `${roleName}:${permKey}`;
    setUpdatingPermKey(key);
    try {
      const { role } = await api.updateRolePermissions(roleName, nextPermissions);
      setRoles((prev) => prev.map((r) => (r.name === role.name ? role : r)));
      showToast(`Updated ${role.label} permissions`);
      await Promise.all([onRefreshMe(), fetchMeta()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update role');
    } finally {
      setUpdatingPermKey(null);
    }
  }

  function canModifyTarget(target: User) {
    return ROLE_LEVEL[currentUser.role] >= ROLE_LEVEL[target.role];
  }

  const pageHeading = {
    overview: {
      title: 'Workspace Overview',
      subtitle: 'Live RBAC posture, active directory metrics, and your assigned capabilities.',
    },
    users: {
      title: 'Users & Roles',
      subtitle: `${users.length} member${users.length === 1 ? '' : 's'} matching current filters`,
    },
    roles: {
      title: 'Roles & Permissions',
      subtitle: 'Granular role-based access control enforced on every API route.',
    },
    audit: {
      title: 'Security Audit Log',
      subtitle: 'Immutable log of logins, privilege changes, and blocked requests.',
    },
  }[tab];

  return (
    <div className="app-shell">
      <header className="header-band">
        <div className="topbar">
          <div className="topbar-left">
            <div className="brand-lockup">
              <span className="brand-mark">
                <Shield size={16} strokeWidth={2.4} />
              </span>
              <span>MONOLITH</span>
            </div>

            <nav className="nav-pills" aria-label="Primary navigation">
              <button
                type="button"
                className={`nav-pill ${tab === 'overview' ? 'active' : ''}`}
                onClick={() => setTab('overview')}
              >
                <LayoutGrid size={15} />
                <span>Dashboard</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${tab === 'users' ? 'active' : ''}`}
                onClick={() => setTab('users')}
              >
                <Users size={15} />
                <span>Users</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${tab === 'roles' ? 'active' : ''}`}
                onClick={() => setTab('roles')}
              >
                <Shield size={15} />
                <span>Roles</span>
              </button>
              <button
                type="button"
                className={`nav-pill ${tab === 'audit' ? 'active' : ''} ${
                  !canReadAudit ? 'locked' : ''
                }`}
                onClick={() => setTab('audit')}
              >
                {canReadAudit ? <Activity size={15} /> : <Lock size={14} />}
                <span>Audit Log</span>
              </button>
            </nav>
          </div>

          <div className="topbar-right">
            <ThemeToggle scheme={scheme} onToggle={onToggleScheme} variant="on-dark" />

            <div className="profile-chip">
              <span className="avatar-sm">{getInitials(currentUser.fullName)}</span>
              <div className="profile-meta">
                <span className="profile-name">{currentUser.fullName}</span>
                <span className="profile-role">{currentUser.role}</span>
              </div>
            </div>

            <button
              type="button"
              className="logout-btn"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>

        <div className="band-hero">
          <div className="band-title-row">
            <div>
              <h1>{pageHeading.title}</h1>
              <p className="band-subtitle">{pageHeading.subtitle}</p>
            </div>

            {tab === 'users' && (
              <button
                type="button"
                className="btn-header-cta"
                disabled={!canCreate}
                title={
                  canCreate
                    ? 'Add a new user account'
                    : 'Requires users:create permission (Manager or Admin)'
                }
                onClick={() => {
                  setEditingUser(null);
                  setUserModalOpen(true);
                }}
              >
                <Plus size={16} />
                <span>Add User</span>
              </button>
            )}
          </div>

          {tab === 'users' && (
            <div className="filter-toolbar">
              <div className="filter-group">
                <div className="search-box">
                  <Search size={15} />
                  <input
                    type="search"
                    className="dark-search"
                    placeholder="Search name, email, role..."
                    aria-label="Search users"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <select
                  className="dark-select"
                  aria-label="Filter by role"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">All Roles</option>
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="member">Member</option>
                </select>

                <select
                  className="dark-select"
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>

                <select
                  className="dark-select"
                  aria-label="Filter by department"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                >
                  <option value="all">All Departments</option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="view-toggle" role="group" aria-label="View layout">
                <button
                  type="button"
                  className={viewMode === 'grid' ? 'active' : ''}
                  aria-label="Grid view"
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  className={viewMode === 'list' ? 'active' : ''}
                  aria-label="List view"
                  onClick={() => setViewMode('list')}
                >
                  <List size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="main-content">
        {tab === 'users' && (
          <>
            {loadingUsers ? (
              <div className="empty-state">Loading directory...</div>
            ) : users.length === 0 ? (
              <div className="empty-state">
                <p style={{ margin: 0 }}>No users match the current filters.</p>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="users-grid">
                {users.map((user) => {
                  const canEditThis = canUpdate && canModifyTarget(user);
                  const canDeleteThis =
                    canDelete && canModifyTarget(user) && user.id !== currentUser.id;
                  const menuOpen = openMenuId === user.id;

                  return (
                    <article key={user.id} className="user-card">
                      {(canEditThis || canDeleteThis) && (
                        <div
                          className="card-menu-wrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="card-menu-trigger"
                            aria-label={`Actions for ${user.fullName}`}
                            onClick={() => setOpenMenuId(menuOpen ? null : user.id)}
                          >
                            <MoreVertical size={16} />
                          </button>

                          {menuOpen && (
                            <div className="card-dropdown">
                              <button
                                type="button"
                                disabled={!canEditThis}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingUser(user);
                                  setUserModalOpen(true);
                                }}
                              >
                                <Edit3 size={14} />
                                <span>Edit user</span>
                              </button>
                              <button
                                type="button"
                                disabled={!canEditThis}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleToggleUserStatus(user);
                                }}
                              >
                                {user.status === 'active' ? (
                                  <>
                                    <UserMinus size={14} />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck size={14} />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                className="danger"
                                disabled={!canDeleteThis}
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDeletingUser(user);
                                }}
                              >
                                <Trash2 size={14} />
                                <span>Delete user</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="user-card-head">
                        <div className="user-avatar-lg">{getInitials(user.fullName)}</div>
                        <h2 className="user-card-name">{user.fullName}</h2>
                        <p className="user-card-title">{user.jobTitle}</p>
                        <div className="badge-row">
                          <span
                            className={`badge ${
                              user.status === 'active' ? 'badge-active' : 'badge-inactive'
                            }`}
                          >
                            {user.status}
                          </span>
                          <span className="badge badge-role">{user.role}</span>
                        </div>
                      </div>

                      <div className="user-contact-box">
                        <div className="user-contact-line" title={user.email}>
                          <Mail size={13} />
                          <span>{user.email}</span>
                        </div>
                        <div className="user-contact-line">
                          <Phone size={13} />
                          <span>{user.phone || 'Not provided'}</span>
                        </div>
                      </div>

                      <div className="user-meta-box">
                        <div className="user-meta-row">
                          <span>Department</span>
                          <strong>{user.department}</strong>
                        </div>
                        <div className="user-meta-row">
                          <span>Date of Joining</span>
                          <strong>{formatDate(user.joinedAt)}</strong>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <section className="surface-card">
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                        <th>Status</th>
                        <th>Department</th>
                        <th>Joined</th>
                        {(canUpdate || canDelete) && <th style={{ textAlign: 'right' }}>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => {
                        const canEditThis = canUpdate && canModifyTarget(user);
                        const canDeleteThis =
                          canDelete && canModifyTarget(user) && user.id !== currentUser.id;
                        return (
                          <tr key={user.id}>
                            <td>
                              <div className="table-user-cell">
                                <span
                                  className="avatar-sm"
                                  style={{
                                    background: 'var(--accent-bg)',
                                    color: 'var(--accent-fg)',
                                  }}
                                >
                                  {getInitials(user.fullName)}
                                </span>
                                <div>
                                  <div style={{ fontWeight: 600 }}>{user.fullName}</div>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                                    {user.email}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="badge badge-role">{user.role}</span>
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  user.status === 'active' ? 'badge-active' : 'badge-inactive'
                                }`}
                              >
                                {user.status}
                              </span>
                            </td>
                            <td>{user.department}</td>
                            <td>{formatDate(user.joinedAt)}</td>
                            {(canUpdate || canDelete) && (
                              <td>
                                <div className="table-actions">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    disabled={!canEditThis}
                                    onClick={() => {
                                      setEditingUser(user);
                                      setUserModalOpen(true);
                                    }}
                                  >
                                    Edit
                                  </button>
                                  {canDelete && (
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      disabled={!canDeleteThis}
                                      onClick={() => setDeletingUser(user)}
                                    >
                                      Delete
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}

        {tab === 'overview' && (
          <div>
            <div className="kpi-grid">
              <article className="kpi-card">
                <div className="kpi-top">
                  <span>Total Users</span>
                  <Users size={16} />
                </div>
                <div className="kpi-value">{summary?.totalUsers ?? users.length}</div>
                <div className="kpi-sub">Registered accounts in SQLite</div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span>Active Accounts</span>
                  <UserCheck size={16} />
                </div>
                <div className="kpi-value">{summary?.activeUsers ?? 0}</div>
                <div className="kpi-sub">
                  {summary?.inactiveUsers ?? 0} currently deactivated
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span>Your Clearance</span>
                  <Shield size={16} />
                </div>
                <div className="kpi-value" style={{ textTransform: 'capitalize' }}>
                  {currentUser.role}
                </div>
                <div className="kpi-sub">
                  {currentUser.permissions.length} active RBAC permissions
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span>Blocked Attempts</span>
                  <Lock size={16} />
                </div>
                <div className="kpi-value">{summary?.deniedEvents ?? 0}</div>
                <div className="kpi-sub">Denied by JWT &amp; RBAC middleware</div>
              </article>
            </div>

            <div className="overview-grid">
              <section className="surface-card">
                <div className="surface-header">
                  <div>
                    <h2>Your Active Permissions</h2>
                    <p>Capabilities granted to your current session ({currentUser.role})</p>
                  </div>
                </div>
                <div className="perm-chips">
                  {permissionCatalog.map((perm) => {
                    const granted = perms.has(perm.key);
                    return (
                      <span
                        key={perm.key}
                        className={`perm-chip ${granted ? 'granted' : ''}`}
                      >
                        {granted ? <Check size={13} /> : <Lock size={12} />}
                        <span className="mono">{perm.key}</span>
                      </span>
                    );
                  })}
                </div>
              </section>

              <section className="surface-card">
                <div className="surface-header">
                  <div>
                    <h2>Role Distribution</h2>
                    <p>Accounts segmented by clearance level</p>
                  </div>
                </div>
                <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {roles.map((r) => {
                    const total = summary?.totalUsers || 1;
                    const pct = Math.round((r.userCount / total) * 100);
                    return (
                      <div key={r.name}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            fontSize: '0.82rem',
                            marginBottom: 6,
                          }}
                        >
                          <strong>{r.label}</strong>
                          <span className="mono" style={{ color: 'var(--ink-secondary)' }}>
                            {r.userCount} ({pct}%)
                          </span>
                        </div>
                        <div
                          style={{
                            height: 8,
                            borderRadius: 999,
                            background: 'var(--bg-inset)',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: 'var(--accent-bg)',
                              borderRadius: 999,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'roles' && (
          <RolesView
            roles={roles}
            permissionCatalog={permissionCatalog}
            canManageRoles={canManageRoles}
            updatingKey={updatingPermKey}
            onTogglePermission={handleToggleRolePermission}
          />
        )}

        {tab === 'audit' && <AuditView canReadAudit={canReadAudit} logs={auditLogs} />}
      </main>

      <UserModal
        open={userModalOpen}
        editingUser={editingUser}
        actorRole={currentUser.role}
        onClose={() => {
          setUserModalOpen(false);
          setEditingUser(null);
        }}
        onSubmit={handleSaveUser}
      />

      <ConfirmDialog
        open={deletingUser !== null}
        title="Delete user account?"
        description={
          deletingUser
            ? `This will permanently remove ${deletingUser.fullName} (${deletingUser.email}) from the workspace.`
            : ''
        }
        confirmLabel="Delete user"
        loading={deleteLoading}
        onCancel={() => setDeletingUser(null)}
        onConfirm={handleConfirmDelete}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={15} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
