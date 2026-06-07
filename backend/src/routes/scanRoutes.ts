import { Router } from 'express';

import { devStore } from '../data/devStore';
import { runScan } from '../services/scanService';
import { asyncHandler } from '../utils/asyncHandler';

export const scanRoutes = Router();

scanRoutes.post(
  '/manual-run',
  asyncHandler(async (_req, res) => {
    const result = await runScan();
    res.json(result);
  }),
);

scanRoutes.get('/history', (_req, res) => {
  res.json(devStore.listScanHistory());
});
