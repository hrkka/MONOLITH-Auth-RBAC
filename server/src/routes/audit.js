import { Router } from 'express';

export function createAuditRouter(db, authenticate, requirePermission) {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('audit:read'), (_req, res) => {
    const logs = db
      .prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50')
      .all()
      .map((row) => ({
        id: row.id,
        actorId: row.actor_id,
        actorEmail: row.actor_email,
        actorRole: row.actor_role,
        action: row.action,
        target: row.target,
        details: row.details,
        status: row.status,
        createdAt: row.created_at,
      }));

    return res.json({ logs });
  });

  router.get('/summary', requirePermission('users:read'), (_req, res) => {
    const totalUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    const activeUsers = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE status = 'active'")
      .get().count;
    const inactiveUsers = totalUsers - activeUsers;
    const roleBreakdown = db
      .prepare('SELECT role, COUNT(*) AS count FROM users GROUP BY role')
      .all();
    const deniedEvents = db
      .prepare("SELECT COUNT(*) AS count FROM audit_logs WHERE status = 'denied'")
      .get().count;

    return res.json({
      summary: {
        totalUsers,
        activeUsers,
        inactiveUsers,
        deniedEvents,
        roleBreakdown,
      },
    });
  });

  return router;
}
