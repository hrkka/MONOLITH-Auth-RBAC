import { Router } from 'express';
import { PERMISSION_CATALOG, VALID_PERMISSIONS } from '../config/rbac.js';
import { recordAudit } from '../db/database.js';

export function createRolesRouter(db, authenticate, requirePermission) {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('roles:read'), (_req, res) => {
    const roleRows = db.prepare('SELECT * FROM roles ORDER BY level DESC').all();
    const countRows = db
      .prepare('SELECT role, COUNT(*) AS count FROM users GROUP BY role')
      .all();
    const countMap = new Map(countRows.map((r) => [r.role, r.count]));

    const roles = roleRows.map((row) => ({
      name: row.name,
      label: row.label,
      description: row.description,
      level: row.level,
      permissions: JSON.parse(row.permissions),
      userCount: countMap.get(row.name) ?? 0,
    }));

    return res.json({
      roles,
      permissionCatalog: PERMISSION_CATALOG,
    });
  });

  router.patch('/:name', requirePermission('roles:manage'), (req, res) => {
    const roleName = String(req.params.name ?? '').trim().toLowerCase();
    const existing = db.prepare('SELECT * FROM roles WHERE name = ?').get(roleName);
    if (!existing) {
      return res.status(404).json({ error: 'Role not found.' });
    }

    const incoming = req.body?.permissions;
    if (!Array.isArray(incoming)) {
      return res.status(400).json({ error: 'Permissions must be an array of permission keys.' });
    }

    const uniquePermissions = [...new Set(incoming.map((p) => String(p)))];
    for (const perm of uniquePermissions) {
      if (!VALID_PERMISSIONS.has(perm)) {
        return res.status(400).json({ error: `Unknown permission "${perm}".` });
      }
    }

    if (roleName === 'admin' && !uniquePermissions.includes('roles:manage')) {
      return res.status(400).json({
        error: 'The admin role must retain "roles:manage" to prevent workspace lockout.',
      });
    }

    db.prepare('UPDATE roles SET permissions = ? WHERE name = ?').run(
      JSON.stringify(uniquePermissions),
      roleName
    );

    recordAudit(db, {
      actor: req.user,
      action: 'roles.update',
      target: roleName,
      details: `Updated permissions (${uniquePermissions.length} active)`,
      status: 'success',
    });

    const userCount =
      db.prepare('SELECT COUNT(*) AS count FROM users WHERE role = ?').get(roleName)?.count ?? 0;

    return res.json({
      role: {
        name: existing.name,
        label: existing.label,
        description: existing.description,
        level: existing.level,
        permissions: uniquePermissions,
        userCount,
      },
    });
  });

  return router;
}
