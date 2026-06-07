import { Router } from 'express';

import {
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
  updateSavedSearch,
} from '../services/savedSearchService';
import { asyncHandler } from '../utils/asyncHandler';

export const savedSearchRoutes = Router();

savedSearchRoutes.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(await listSavedSearches());
  }),
);

savedSearchRoutes.post(
  '/',
  asyncHandler(async (req, res) => {
    const { savedSearch, error } = await createSavedSearch(req.body ?? {});
    if (error) {
      res.status(400).json({ error: true, message: error });
      return;
    }
    res.status(201).json(savedSearch);
  }),
);

savedSearchRoutes.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const updated = await updateSavedSearch(req.params.id, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: true, message: 'Saved search not found' });
      return;
    }
    res.json(updated);
  }),
);

savedSearchRoutes.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const ok = await deleteSavedSearch(req.params.id);
    if (!ok) {
      res.status(404).json({ error: true, message: 'Saved search not found' });
      return;
    }
    res.json({ ok: true });
  }),
);
