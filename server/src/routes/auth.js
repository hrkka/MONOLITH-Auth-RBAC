import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getRoleByName, recordAudit, sanitizeUser } from '../db/database.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export function createAuthRouter(db, jwtSecret, jwtExpiresIn, authenticate) {
  const router = Router();

  function signToken(userRow) {
    return jwt.sign({ sub: userRow.id, role: userRow.role }, jwtSecret, {
      expiresIn: jwtExpiresIn,
    });
  }

  router.post('/register', (req, res) => {
    const fullName = String(req.body?.fullName ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const jobTitle = String(req.body?.jobTitle ?? 'Team Member').trim() || 'Team Member';
    const department = String(req.body?.department ?? 'General').trim() || 'General';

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

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const joinedAt = new Date().toISOString().slice(0, 10);

    const result = db
      .prepare(`
        INSERT INTO users (full_name, email, password_hash, role, job_title, department, phone, status, joined_at)
        VALUES (?, ?, ?, 'member', ?, ?, '', 'active', ?)
      `)
      .run(fullName, email, passwordHash, jobTitle, department, joinedAt);

    const created = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const role = getRoleByName(db, created.role);
    const user = sanitizeUser(created, role?.permissions ?? []);

    recordAudit(db, {
      actor: user,
      action: 'auth.register',
      target: user.email,
      details: 'Self-registered new account with default member role',
      status: 'success',
    });

    return res.status(201).json({
      token: signToken(created),
      user,
    });
  });

  router.post('/login', (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
      recordAudit(db, {
        actor: { email, role: 'guest' },
        action: 'auth.login',
        target: email,
        details: 'Failed login attempt (invalid credentials)',
        status: 'denied',
      });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (userRow.status !== 'active') {
      recordAudit(db, {
        actor: { id: userRow.id, email: userRow.email, role: userRow.role },
        action: 'auth.login',
        target: userRow.email,
        details: 'Blocked login attempt for inactive account',
        status: 'denied',
      });
      return res.status(403).json({ error: 'Your account is inactive. Contact an administrator.' });
    }

    const role = getRoleByName(db, userRow.role);
    const user = sanitizeUser(userRow, role?.permissions ?? []);

    recordAudit(db, {
      actor: user,
      action: 'auth.login',
      target: user.email,
      details: `Signed in as ${user.role}`,
      status: 'success',
    });

    return res.json({
      token: signToken(userRow),
      user,
    });
  });

  router.get('/me', authenticate, (req, res) => {
    return res.json({ user: req.user });
  });

  return router;
}
