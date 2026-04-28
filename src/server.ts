// src/server.ts
//
// Entry point — creates HTTP server, attaches Socket.io, starts listening.

import 'dotenv/config';
import http from 'http';
import { createApp } from './app';
import { createSocketServer } from './shared/utils/socket';
import { connectDatabase, disconnectDatabase } from './shared/utils/prisma';
import { config } from './shared/config';
import { logger } from './shared/utils/logger';

async function bootstrap(): Promise<void> {
  // 1. Connect to database
  await connectDatabase();

  // 2. Create Express app
  const app = createApp();

  // 3. Wrap in HTTP server (required for Socket.io)
  const httpServer = http.createServer(app);

  // 4. Attach Socket.io
  const io = createSocketServer(httpServer);

  // 5. Start listening
  httpServer.listen(config.port, () => {
    logger.info(`🚀 Server running`, {
      port: config.port,
      env: config.env,
      http: `http://localhost:${config.port}`,
      ws: `ws://localhost:${config.port}`,
    });
  });

  // 6. Graceful shutdown
  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);

    httpServer.close(async () => {
      logger.info('HTTP server closed');
      io.close();
      await disconnectDatabase();
      logger.info('Shutdown complete');
      process.exit(0);
    });

    // Force shutdown after 10s
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT',  () => void shutdown('SIGINT'));

  // Unhandled rejection safety net
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', { reason });
  });

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { message: err.message, stack: err.stack });
    process.exit(1);
  });
}

bootstrap().catch((err: Error) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
