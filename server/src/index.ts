import path from 'node:path';
import { createApp } from './app.js';
import { initDatabase } from './db/connection.js';

const PORT = Number(process.env.PORT ?? 3000);
const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data/expim.db');
const CLIENT_DIST = path.resolve(process.cwd(), 'client/dist');

const db = initDatabase(DB_PATH);
const app = createApp(db, CLIENT_DIST);

const server = app.listen(PORT, () => {
  console.log(`EXPIM Analytics server listening on http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
