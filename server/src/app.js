import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAllowedOrigins, isOriginAllowed } from './config/cors.js';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import aiRouter from './routes/ai.js';
import authRouter from './routes/auth.js';
import focusRouter from './routes/focus.js';
import guildsRouter from './routes/guilds.js';
import questsRouter from './routes/quests.js';
import reportsRouter from './routes/reports.js';
import rewardsRouter from './routes/rewards.js';
import statusRouter from './routes/status.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../../client/dist');

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  const allowedOrigins = buildAllowedOrigins(env.clientUrl);

  app.use(
    cors({
      origin(origin, callback) {
        return callback(null, isOriginAllowed(origin, allowedOrigins));
      },
    })
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'system-api' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/quests', questsRouter);
  app.use('/api/status', statusRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/rewards', rewardsRouter);
  app.use('/api/focus', focusRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/guilds', guildsRouter);

  if (env.serveClient && fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'))) {
    app.use(express.static(CLIENT_DIST_DIR));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
