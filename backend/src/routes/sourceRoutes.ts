import { Router } from 'express';

import { ALL_SOURCES } from '../services/sourceRegistry';

export const sourceRoutes = Router();

sourceRoutes.get('/', (_req, res) => {
  res.json(
    ALL_SOURCES.map((s) => ({
      id: s.id,
      name: s.name,
      enabled: s.enabled,
      mode: s.mode,
    })),
  );
});
