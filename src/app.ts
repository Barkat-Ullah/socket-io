// src/app.ts

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './shared/config';
import { logger } from './shared/utils/logger';
import { errorHandler, notFoundHandler } from './shared/middleware/errorHandler';

// Module routers
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/auth/users.routes';
import { chatRouter } from './modules/chat/chat.routes';
import { signalingRouter } from './modules/signaling/signaling.routes';

export function createApp(): Application {
  const app = express();

  // ── Security ───────────────────────────────────────────────────────────────
  app.use(helmet());
  app.use(
    cors({
      origin: config.cors.allowedOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // ── Parsing ────────────────────────────────────────────────────────────────
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // ── Logging ────────────────────────────────────────────────────────────────
  app.use(
    morgan('combined', {
      stream: {
        write: (message) => logger.http(message.trim()),
      },
      skip: () => config.env === 'test',
    })
  );

  // ── Health check ───────────────────────────────────────────────────────────
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version ?? '1.0.0',
    });
  });

  // ── API Routes ─────────────────────────────────────────────────────────────
  app.use('/api/auth',      authRouter);
  app.use('/api/users',     usersRouter);
  app.use('/api/chat',      chatRouter);
  app.use('/api/signaling', signalingRouter);

  // ── 404 + Error handlers ───────────────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
