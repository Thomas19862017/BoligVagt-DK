// Express-app for backendbbr.

import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';

import { env } from './config/env';
import { bbrRoutes } from './routes/bbrRoutes';
import { healthRoutes } from './routes/healthRoutes';
import { logger } from './utils/logger';

export function createServer() {
  const app = express();

  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json());

  app.use((req, _res, next) => {
    logger.info(`${req.method} ${req.url}`);
    next();
  });

  app.use('/health', healthRoutes);
  app.use('/api/bbr', bbrRoutes);

  app.use((req: Request, res: Response) => {
    res.status(404).json({ error: true, message: `Ukendt rute: ${req.method} ${req.url}` });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Intern serverfejl';
    logger.error('Fejl i request:', message);
    res.status(500).json({ error: true, message });
  });

  return app;
}
