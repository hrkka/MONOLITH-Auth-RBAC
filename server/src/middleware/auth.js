import jwt from 'jsonwebtoken';
import { getRoleByName, recordAudit, sanitizeUser } from '../db/database.js';

export function createAuthMiddleware(db, jwtSecret) {
  function authenticate(req, res, next) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const token = header.slice(7).trim();
    try {
      const payload = jwt.verify(token, jwtSecret);
      const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
      if (!userRow) {
        return res.status(401).json({ error: 'User account no longer exists' });
      }
      if (userRow.status !== 'active') {
        return res.status(403).json({ error: 'Account is deactivated. Contact an administrator.' });
      }
      const role = getRoleByName(db, userRow.role);
      req.user = sanitizeUser(userRow, role?.permissions ?? []);
      req.roleLevel = role?.level ?? 0;
      next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session token' });
    }
  }

  function requirePermission(permission) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      if (!req.user.permissions.includes(permission)) {
        recordAudit(db, {
          actor: req.user,
          action: `denied.${permission}`,
          target: req.originalUrl,
          details: `Role "${req.user.role}" attempted action requiring "${permission}"`,
          status: 'denied',
        });
        return res.status(403).json({
          error: `Access denied. Missing required permission: ${permission}`,
          requiredPermission: permission,
        });
      }
      next();
    };
  }

  return { authenticate, requirePermission };
}
