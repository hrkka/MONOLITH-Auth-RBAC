import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4000);
const dbPath = process.env.DB_PATH || path.join(__dirname, '../data/monolith.sqlite');

const app = createApp({ dbPath });

const server = app.listen(port, (err) => {
  if (err) {
    console.error('[server listen error]', err);
    process.exit(1);
  }
  console.log(`MONOLITH API listening on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      app.locals.db?.close?.();
      process.exit(0);
    });
  });
}
