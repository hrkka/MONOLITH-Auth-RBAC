import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('MONOLITH Auth & RBAC API', () => {
  let app;
  let adminToken;
  let managerToken;
  let memberToken;

  before(async () => {
    app = createApp({ dbPath: ':memory:', jwtSecret: 'test-secret-key' });

    const [adminRes, managerRes, memberRes] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@monolith.dev', password: 'Admin123!' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'manager@monolith.dev', password: 'Manager123!' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'member@monolith.dev', password: 'Member123!' }),
    ]);

    assert.equal(adminRes.status, 200);
    assert.equal(managerRes.status, 200);
    assert.equal(memberRes.status, 200);

    adminToken = adminRes.body.token;
    managerToken = managerRes.body.token;
    memberToken = memberRes.body.token;
  });

  it('returns health check', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const res = await request(app).get('/api/users');
    assert.equal(res.status, 401);
  });

  it('rejects inactive accounts and invalid credentials on login', async () => {
    const badPass = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@monolith.dev', password: 'WrongPassword1!' });
    assert.equal(badPass.status, 401);

    const inactive = await request(app)
      .post('/api/auth/login')
      .send({ email: 'henrik.solberg@monolith.dev', password: 'Member123!' });
    assert.equal(inactive.status, 403);
  });

  it('registers a new user with default member role and validates password strength', async () => {
    const weak = await request(app).post('/api/auth/register').send({
      fullName: 'Weak Pass',
      email: 'weak@monolith.dev',
      password: 'password',
    });
    assert.equal(weak.status, 400);

    const ok = await request(app).post('/api/auth/register').send({
      fullName: 'Clara Novak',
      email: 'clara.novak@monolith.dev',
      password: 'Password1!',
    });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.user.role, 'member');
    assert.ok(ok.body.token);

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Clara Duplicate',
      email: 'clara.novak@monolith.dev',
      password: 'Password1!',
    });
    assert.equal(dup.status, 409);
  });

  it('enforces member read-only permissions (403 on write, roles:manage, audit:read)', async () => {
    const listRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.users.length >= 8);

    const createRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        fullName: 'Blocked User',
        email: 'blocked@monolith.dev',
        password: 'Password1!',
        role: 'member',
      });
    assert.equal(createRes.status, 403);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${memberToken}`);
    assert.equal(auditRes.status, 403);

    const rolePatch = await request(app)
      .patch('/api/roles/member')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ permissions: ['users:read', 'users:delete'] });
    assert.equal(rolePatch.status, 403);
  });

  it('enforces manager hierarchy (can manage members, cannot escalate to admin or delete)', async () => {
    const createMember = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        fullName: 'Lucas Meyer',
        email: 'lucas.meyer@monolith.dev',
        password: 'Password1!',
        role: 'member',
        jobTitle: 'QA Engineer',
        department: 'Engineering',
      });
    assert.equal(createMember.status, 201);
    const createdId = createMember.body.user.id;

    const createAdmin = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        fullName: 'Escalated Admin',
        email: 'fakeadmin@monolith.dev',
        password: 'Password1!',
        role: 'admin',
      });
    assert.equal(createAdmin.status, 403);

    const editAdmin = await request(app)
      .patch('/api/users/1')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ jobTitle: 'Hacked' });
    assert.equal(editAdmin.status, 403);

    const deleteMember = await request(app)
      .delete(`/api/users/${createdId}`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(deleteMember.status, 403);
  });

  it('grants admin full CRUD, role permission editing, lockout protection, and audit trail', async () => {
    const createRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Temp Contractor',
        email: 'temp@monolith.dev',
        password: 'Password1!',
        role: 'member',
        jobTitle: 'Contractor',
        department: 'Operations',
      });
    assert.equal(createRes.status, 201);
    const id = createRes.body.user.id;

    const updateRes = await request(app)
      .patch(`/api/users/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'manager', status: 'inactive' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.user.role, 'manager');
    assert.equal(updateRes.body.user.status, 'inactive');

    const selfDelete = await request(app)
      .delete('/api/users/1')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(selfDelete.status, 400);

    const deleteRes = await request(app)
      .delete(`/api/users/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(deleteRes.status, 200);

    const lockoutAttempt = await request(app)
      .patch('/api/roles/admin')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ permissions: ['users:read'] });
    assert.equal(lockoutAttempt.status, 400);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(auditRes.status, 200);
    assert.ok(auditRes.body.logs.some((l) => l.status === 'denied'));
    assert.ok(auditRes.body.logs.some((l) => l.action === 'users.delete'));
  });
});
