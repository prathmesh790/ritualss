import http from 'http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { initSocketServer } from './integrations/socket.js';
import { startGroupDeadlineWorker, stopGroupDeadlineWorker } from './jobs/groupDeadlineWorker.js';

async function bootstrap() {
  await connectDatabase();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startGroupDeadlineWorker();

  httpServer.listen(env.port, '0.0.0.0', () => {
    logger.info('Rituals backend server listening', {
      port: env.port,
      nodeEnv: env.nodeEnv,
      frontendUrl: env.frontendUrl,
    });
  });

  const shutdown = async (signal) => {
    logger.info('Graceful shutdown initiated', { signal });
    stopGroupDeadlineWorker();
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start Rituals backend', { err });
  process.exit(1);
});
