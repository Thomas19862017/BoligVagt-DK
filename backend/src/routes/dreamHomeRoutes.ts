import { Router } from 'express';

import {
  createDreamHome,
  deleteDreamHome,
  listDreamHomes,
  updateDreamHome,
} from '../services/dreamHomeService';
import { asyncHandler } from '../utils/asyncHandler';

export const dreamHomeRoutes = Router();

dreamHomeRoutes.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await listDreamHomes());
  }),
);

dreamHomeRoutes.post(
  '/',
  asyncHandler(async (req, res) => {
    const { dreamHome, error } = await createDreamHome(req.body ?? {});
    if (error) {
      res.status(400).json({ error: true, message: error });
      return;
    }
    res.status(201).json(dreamHome);
  }),
);

dreamHomeRoutes.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const updated = await updateDreamHome(req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: true, message: 'Dream home not found' });
      return;
    }
    res.json(updated);
  }),
);

dreamHomeRoutes.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const ok = await deleteDreamHome(req.params.id);
    if (!ok) {
      res.status(404).json({ error: true, message: 'Dream home not found' });
      return;
    }
    res.json({ ok: true });
  }),
);
