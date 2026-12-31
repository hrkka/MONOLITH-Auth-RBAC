import { Lock, ShieldAlert } from 'lucide-react';
import type { AuditLogEntry } from '../types';

interface AuditViewProps {
  canReadAudit: boolean;
  logs: AuditLogEntry[];
}

export function AuditView({ canReadAudit, logs }: AuditViewProps) {
  if (!canReadAudit) {
    return (
      <section className="empty-state">
        <Lock size={34} style={{ marginBottom: 12, color: 'var(--ink-primary)' }} />
        <h2 style={{ margin: '0 0 8px', fontSize: '1.15rem', color: 'var(--ink-primary)' }}>
          Audit Log Restricted
        </h2>
        <p style={{ margin: '0 auto', maxWidth: 440, fontSize: '0.875rem' }}>
          Your current role does not include the <code className="mono">audit:read</code>{' '}
          permission. Sign in as a <strong>Manager</strong> or <strong>Admin</strong> to inspect
          authentication events and access denials.
        </p>
      </section>
    );
  }

  return (
    <section className="surface-card">
      <div className="surface-header">
        <div>
          <h2>Security &amp; RBAC Audit Trail</h2>
          <p>Latest 50 persisted authentication, directory, and access-control events.</p>
        </div>
        <span className="badge badge-role">{logs.length} events</span>
      </div>

      {logs.length === 0 ? (
        <div className="empty-state" style={{ border: 'none' }}>
          <ShieldAlert size={28} />
          <p>No audit events recorded yet.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Action</th>
                <th>Actor</th>
                <th>Target</th>
                <th>Details</th>
                <th>Timestamp (UTC)</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <span
                      className={`badge ${
                        entry.status === 'denied' ? 'badge-denied' : 'badge-active'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </td>
                  <td>
                    <code className="mono" style={{ fontSize: '0.78rem' }}>
                      {entry.action}
                    </code>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{entry.actorEmail}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                      {entry.actorRole}
                    </div>
                  </td>
                  <td className="mono" style={{ fontSize: '0.78rem' }}>
                    {entry.target}
                  </td>
                  <td style={{ color: 'var(--ink-secondary)', maxWidth: 320 }}>
                    {entry.details}
                  </td>
                  <td className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    {entry.createdAt}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
