import { Check, Lock, Minus, Shield } from 'lucide-react';
import type { PermissionItem, RoleDefinition, RoleName } from '../types';

interface RolesViewProps {
  roles: RoleDefinition[];
  permissionCatalog: PermissionItem[];
  canManageRoles: boolean;
  updatingKey: string | null;
  onTogglePermission: (roleName: RoleName, permKey: string, nextPermissions: string[]) => void;
}

export function RolesView({
  roles,
  permissionCatalog,
  canManageRoles,
  updatingKey,
  onTogglePermission,
}: RolesViewProps) {
  return (
    <div>
      {!canManageRoles && (
        <div className="notice-banner" role="status">
          <Lock size={16} aria-hidden="true" />
          <span>
            Read-only RBAC view. Only users with the <code className="mono">roles:manage</code>{' '}
            permission (Admin) can modify role capabilities.
          </span>
        </div>
      )}

      <div className="roles-cards">
        {roles.map((role) => (
          <article key={role.name} className="role-card">
            <div className="role-card-top">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Shield size={18} />
                <h3>{role.label}</h3>
              </div>
              <span className="badge badge-role">Level {role.level}</span>
            </div>
            <p>{role.description}</p>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: 10,
                borderTop: '1px solid var(--border-subtle)',
                fontSize: '0.78rem',
                color: 'var(--ink-secondary)',
              }}
            >
              <span>
                <strong style={{ color: 'var(--ink-primary)' }}>{role.userCount}</strong> assigned
                users
              </span>
              <span className="mono">
                {role.permissions.length}/{permissionCatalog.length} perms
              </span>
            </div>
          </article>
        ))}
      </div>

      <section className="surface-card">
        <div className="surface-header">
          <div>
            <h2>Permission Matrix</h2>
            <p>
              {canManageRoles
                ? 'Click any cell to grant or revoke a capability in real time.'
                : 'Live permissions enforced by the Express RBAC middleware.'}
            </p>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Permission</th>
                <th>Category</th>
                {roles.map((role) => (
                  <th key={role.name} style={{ textAlign: 'center' }}>
                    {role.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permissionCatalog.map((perm) => (
                <tr key={perm.key}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{perm.label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                      <code className="mono">{perm.key}</code> — {perm.description}
                    </div>
                  </td>
                  <td>
                    <span className="badge badge-role">{perm.category}</span>
                  </td>
                  {roles.map((role) => {
                    const hasPerm = role.permissions.includes(perm.key);
                    const isLocked = role.name === 'admin' && perm.key === 'roles:manage';
                    const cellId = `${role.name}:${perm.key}`;
                    const disabled = !canManageRoles || isLocked || updatingKey === cellId;

                    return (
                      <td key={role.name} style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className={`perm-toggle-btn ${hasPerm ? 'active' : ''}`}
                          disabled={disabled}
                          aria-pressed={hasPerm}
                          aria-label={`${role.label} ${perm.label}`}
                          title={
                            isLocked
                              ? 'Protected to prevent admin lockout'
                              : canManageRoles
                                ? hasPerm
                                  ? `Revoke ${perm.key} from ${role.label}`
                                  : `Grant ${perm.key} to ${role.label}`
                                : `${role.label}: ${hasPerm ? 'Granted' : 'Not granted'}`
                          }
                          onClick={() => {
                            const next = hasPerm
                              ? role.permissions.filter((p) => p !== perm.key)
                              : [...role.permissions, perm.key];
                            onTogglePermission(role.name, perm.key, next);
                          }}
                        >
                          {hasPerm ? <Check size={15} /> : <Minus size={14} />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
