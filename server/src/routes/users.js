import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getRoleByName, recordAudit, sanitizeUser } from '../db/database.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export function createUsersRouter(db, authenticate, requirePermission) {
  const router = Router();
  router.use(authenticate);

  router.get('/', requirePermission('users:read'), (req, res) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const role = String(req.query.role ?? '').trim().toLowerCase();
    const status = String(req.query.status ?? '').trim().toLowerCase();
    const department = String(req.query.department ?? '').trim();

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(
        '(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ? OR LOWER(job_title) LIKE ? OR LOWER(department) LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }
    if (role && role !== 'all') {
      conditions.push('role = ?');
      params.push(role);
    }
    if (status && status !== 'all') {
      conditions.push('status = ?');
      params.push(status);
    }
    if (department && department !== 'all') {
      conditions.push('department = ?');
      params.push(department);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db.prepare(`SELECT * FROM users ${where} ORDER BY id ASC`).all(...params);

    const roleMap = new Map();
    for (const r of db.prepare('SELECT name, permissions FROM roles').all()) {
      roleMap.set(r.name, JSON.parse(r.permissions));
    }

    const users = rows.map((row) => sanitizeUser(row, roleMap.get(row.role) ?? []));
    const departments = db
      .prepare('SELECT DISTINCT department FROM users ORDER BY department ASC')
      .all()
      .map((d) => d.department);

    return res.json({ users, departments });
  });

  router.post('/', requirePermission('users:create'), (req, res) => {
    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const requestedRole = String(req.body?.role ?? 'member').trim().toLowerCase();
    const jobTitle = String(req.body?.jobTitle ?? 'Team Member').trim() || 'Team Member';
    const department = String(req.body?.department ?? 'Engineering').trim() || 'Engineering';
    const phone = String(req.body?.phone ?? '').trim();
    const status = req.body?.status === 'inactive' ? 'inactive' : 'active';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!PASSWORD_RE.test(password)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters and include a number and a special character.',
      });
    }

    const targetRole = getRoleByName(db, requestedRole);
    if (!targetRole) {
      return res.status(400).json({ error: `Invalid role "${requestedRole}".` });
    }

    if (targetRole.level > req.roleLevel || (requestedRole === 'admin' && !req.user.permissions.includes('roles:manage'))) {
      recordAudit(db, {
        actor: req.user,
        action: 'users.create',
        target: email,
        details: `Denied privilege escalation while creating role "${requestedRole}"`,
        status: 'denied',
      });
      return res.status(403).json({
        error: 'You cannot assign a role higher than your own clearance level.',
      });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const joinedAt = new Date().toISOString().slice(0, 10);

    const result = db
      .prepare(`
        INSERT INTO users (full_name, email, password_hash, role, job_title, department, phone, status, joined_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(fullName, email, passwordHash, requestedRole, jobTitle, department, phone, status, joinedAt);

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const user = sanitizeUser(created, targetRole.permissions);

    recordAudit(db, {
      actor: req.user,
      action: 'users.create',
      target: user.email,
      details: `Created user with role "${user.role}" in ${user.department}`,
      status: 'success',
    });

    return res.status(201).json({ user });
  });

  router.patch('/:id', requirePermission('users:update'), (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }

    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const existingRole = getRoleByName(db, existing.role);
    if (existingRole.level > req.roleLevel) {
      recordAudit(db, {
        actor: req.user,
        action: 'users.update',
        target: existing.email,
        details: `Denied edit on higher-privilege user (${existing.role})`,
        status: 'denied',
      });
      return res.status(403).json({ error: 'You cannot modify an account with a higher role.' });
    }

    const fullName = req.body?.fullName !== undefined ? String(req.body.fullName).trim() : existing.full_name;
    const jobTitle = req.body?.jobTitle !== undefined ? String(req.body.jobTitle).trim() : existing.job_title;
    const department = req.body?.department !== undefined ? String(req.body.department).trim() : existing.department;
    const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : existing.phone;
    const status = req.body?.status !== undefined ? String(req.body.status).trim().toLowerCase() : existing.status;
    const nextRoleName = req.body?.role !== undefined ? String(req.body.role).trim().toLowerCase() : existing.role;

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!['active', 'inactive'].includes(status)) {
      return res.status(400).json({ error: 'Status must be either "active" or "inactive".' });
    }

    const nextRole = getRoleByName(db, nextRoleName);
    if (!nextRole) {
      return res.status(400).json({ error: `Invalid role "${nextRoleName}".` });
    }

    if (nextRoleName !== existing.role) {
      if (!req.user.permissions.includes('roles:manage') && nextRole.level > req.roleLevel) {
        return res.status(403).json({ error: 'You do not have permission to assign this role.' });
      }
      if (nextRole.level > req.roleLevel) {
        return res.status(403).json({ error: 'Cannot escalate user above your own role.' });
      }
    }

    if (existing.role === 'admin' && (nextRoleName !== 'admin' || status !== 'active')) {
      const activeAdmins = db
        .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND status = 'active'")
        .get().count;
      if (activeAdmins <= 1) {
        return res.status(400).json({
          error: 'Cannot demote or deactivate the last active administrator.',
        });
      }
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?, job_title = ?, department = ?, phone = ?, status = ?, role = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(fullName, jobTitle, department, phone, status, nextRoleName, userId);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const user = sanitizeUser(updated, nextRole.permissions);

    const changes = [];
    if (existing.role !== nextRoleName) changes.push(`role: ${existing.role} -> ${nextRoleName}`);
    if (existing.status !== status) changes.push(`status: ${existing.status} -> ${status}`);
    if (existing.department !== department) changes.push(`department: ${department}`);
    if (existing.full_name !== fullName) changes.push(`name updated`);

    recordAudit(db, {
      actor: req.user,
      action: existing.role !== nextRoleName ? 'users.role_change' : 'users.update',
      target: user.email,
      details: changes.join(', ') || 'Updated user profile',
      status: 'success',
    });

    return res.json({ user });
  });

  router.delete('/:id', requirePermission('users:delete'), (req, res) => {
    const userId = Number(req.params.id);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'Invalid user ID.' });
    }

    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own active account.' });
    }

    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!existing) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const existingRole = getRoleByName(db, existing.role);
    if (existingRole.level > req.roleLevel) {
      return res.status(403).json({ error: 'You cannot delete an account with a higher role.' });
    }

    if (existing.role === 'admin' && existing.status === 'active') {
      const activeAdmins = db
        .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND status = 'active'")
        .get().count;
      if (activeAdmins <= 1) {
        return res.status(400).json({ error: 'Cannot delete the last active administrator.' });
      }
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(userId);

    recordAudit(db, {
      actor: req.user,
      action: 'users.delete',
      target: existing.email,
      details: `Deleted ${existing.role} account (${existing.full_name})`,
      status: 'success',
    });

    return res.json({ deletedId: userId });
  });

  return router;
}
