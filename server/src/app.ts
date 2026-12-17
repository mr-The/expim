import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ensureSeeded } from './db/seed.js';
import { createApiRouter } from './routes/api.js';

export function createApp(db: DatabaseSync, clientDistDir?: string) {
  ensureSeeded(db);

  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api', createApiRouter(db));

  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}
