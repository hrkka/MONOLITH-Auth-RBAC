import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { DEFAULT_ROLES } from '../config/rbac.js';

const SEED_USERS = [
  {
    full_name: 'Elena Vance',
    email: 'admin@monolith.dev',
    password: 'Admin123!',
    role: 'admin',
    job_title: 'Principal Architect',
    department: 'Engineering',
    phone: '+1 (415) 555-0101',
    status: 'active',
    joined_at: '2023-01-15',
  },
  {
    full_name: 'Marcus Sterling',
    email: 'manager@monolith.dev',
    password: 'Manager123!',
    role: 'manager',
    job_title: 'Engineering Manager',
    department: 'Engineering',
    phone: '+1 (415) 555-0104',
    status: 'active',
    joined_at: '2023-06-10',
  },
  {
    full_name: 'Sofia Lindqvist',
    email: 'member@monolith.dev',
    password: 'Member123!',
    role: 'member',
    job_title: 'Product Designer',
    department: 'Design',
    phone: '+1 (415) 555-0109',
    status: 'active',
    joined_at: '2024-02-20',
  },
  {
    full_name: 'Julian Mercer',
    email: 'julian.mercer@monolith.dev',
    password: 'Member123!',
    role: 'manager',
    job_title: 'Security Lead',
    department: 'Security',
    phone: '+1 (415) 555-0112',
    status: 'active',
    joined_at: '2023-09-05',
  },
  {
    full_name: 'Nadia Al-Mansoor',
    email: 'nadia.almansoor@monolith.dev',
    password: 'Member123!',
    role: 'member',
    job_title: 'Frontend Engineer',
    department: 'Engineering',
    phone: '+1 (415) 555-0118',
    status: 'active',
    joined_at: '2024-04-12',
  },
  {
    full_name: 'Henrik Solberg',
    email: 'henrik.solberg@monolith.dev',
    password: 'Member123!',
    role: 'member',
    job_title: 'Operations Analyst',
    department: 'Operations',
    phone: '+1 (415) 555-0123',
    status: 'inactive',
    joined_at: '2022-11-08',
  },
  {
    full_name: 'Camila Reyes',
    email: 'camila.reyes@monolith.dev',
    password: 'Member123!',
    role: 'member',
    job_title: 'Design Systems Lead',
    department: 'Design',
    phone: '+1 (415) 555-0131',
    status: 'active',
    joined_at: '2024-01-19',
  },
  {
    full_name: 'Kenji Takahashi',
    email: 'kenji.takahashi@monolith.dev',
    password: 'Member123!',
    role: 'member',
    job_title: 'Backend Engineer',
    department: 'Engineering',
    phone: '+1 (415) 555-0144',
    status: 'active',
    joined_at: '2024-08-03',
  },
];

export function initDatabase(dbPath = ':memory:') {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS roles (
      name TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      level INTEGER NOT NULL,
      permissions TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL REFERENCES roles(name),
      job_title TEXT NOT NULL DEFAULT 'Team Member',
      department TEXT NOT NULL DEFAULT 'General',
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      joined_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id INTEGER,
      actor_email TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success', 'denied')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const roleCount = db.prepare('SELECT COUNT(*) AS count FROM roles').get().count;
  if (roleCount === 0) {
    const insertRole = db.prepare(
      'INSERT INTO roles (name, label, description, level, permissions) VALUES (?, ?, ?, ?, ?)'
    );
    for (const role of DEFAULT_ROLES) {
      insertRole.run(
        role.name,
        role.label,
        role.description,
        role.level,
        JSON.stringify(role.permissions)
      );
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, role, job_title, department, phone, status, joined_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const user of SEED_USERS) {
      const hash = bcrypt.hashSync(user.password, 10);
      insertUser.run(
        user.full_name,
        user.email.toLowerCase(),
        hash,
        user.role,
        user.job_title,
        user.department,
        user.phone,
        user.status,
        user.joined_at
      );
    }

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target, details, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertAudit.run(
      1,
      'admin@monolith.dev',
      'admin',
      'system.seed',
      'workspace',
      'Initialized default RBAC roles and sample team directory',
      'success'
    );
  }

  return db;
}

export function getRoleByName(db, roleName) {
  const row = db.prepare('SELECT * FROM roles WHERE name = ?').get(roleName);
  if (!row) return null;
  return {
    ...row,
    permissions: JSON.parse(row.permissions),
  };
}

export function sanitizeUser(row, permissions = []) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    jobTitle: row.job_title,
    department: row.department,
    phone: row.phone,
    status: row.status,
    joinedAt: row.joined_at,
    createdAt: row.created_at,
    permissions,
  };
}

export function recordAudit(db, { actor, action, target, details = '', status = 'success' }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target, details, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    actor?.id ?? null,
    actor?.email ?? 'anonymous',
    actor?.role ?? 'guest',
    action,
    target,
    details,
    status
  );
}
