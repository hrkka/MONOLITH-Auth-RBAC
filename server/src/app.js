import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { initDatabase } from './db/database.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';
import { createRolesRouter } from './routes/roles.js';
import { createAuditRouter } from './routes/audit.js';

export function createApp({
  dbPath = ':memory:',
  jwtSecret = process.env.JWT_SECRET || 'monolith-dev-secret-change-in-prod',
  jwtExpiresIn = process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173',
} = {}) {
  const db = initDatabase(dbPath);
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: clientOrigin,
      credentials: false,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  const { authenticate, requirePermission } = createAuthMiddleware(db, jwtSecret);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'monolith-rbac-api' });
  });

  app.use('/api/auth', createAuthRouter(db, jwtSecret, jwtExpiresIn, authenticate));
  app.use('/api/users', createUsersRouter(db, authenticate, requirePermission));
  app.use('/api/roles', createRolesRouter(db, authenticate, requirePermission));
  app.use('/api/audit', createAuditRouter(db, authenticate, requirePermission));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  app.use((err, _req, res, _next) => {
    console.error('[server error]', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.locals.db = db;
  return app;
}
