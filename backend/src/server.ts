// Express-app for BoligVagt DK backend-prototype (STEP 8).

import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';

import { env } from './config/env';
import { addressRoutes } from './routes/addressRoutes';
import { bbrRoutes } from './routes/bbrRoutes';
import { dreamHomeRoutes } from './routes/dreamHomeRoutes';
import { healthRoutes } from './routes/healthRoutes';
import { manualListingRoutes } from './routes/manualListingRoutes';
import { matchRoutes } from './routes/matchRoutes';
import { notificationRoutes } from './routes/notificationRoutes';
import { savedSearchRoutes } from './routes/savedSearchRoutes';
import { scanRoutes } from './routes/scanRoutes';
import { sourceRoutes } from './routes/sourceRoutes';
import { logger } from './utils/logger';

export function createServer() {
  const app = express();

  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json());

  // Venlig fejl ved ugyldig JSON i request-body (i stedet for 500).
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
      res.status(400).json({ error: true, message: 'Ugyldig JSON i request body.' });
      return;
    }
    next(err);
  });

  // Simpel request-log.
  app.use((req, _res, next) => {
    logger.info(`${req.method} ${req.url}`);
    next();
  });

  // Health (uden /api-prefix).
  app.use('/health', healthRoutes);

  // API.
  app.use('/api/dream-homes', dreamHomeRoutes);
  app.use('/api/saved-searches', savedSearchRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/sources', sourceRoutes);
  app.use('/api/scan', scanRoutes);
  app.use('/api/manual-listings', manualListingRoutes);
  app.use('/api/address', addressRoutes);
  app.use('/api/bbr', bbrRoutes);

  // 404-handler (ukendt rute).
  app.use((req: Request, res: Response) => {
    res.status(404).json({ error: true, message: `Ukendt rute: ${req.method} ${req.url}` });
  });

  // Error-handler (fanger fejl fra routes/asyncHandler).
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Intern serverfejl';
    logger.error('Fejl i request:', message);
    res.status(500).json({ error: true, message });
  });

  return app;
}
