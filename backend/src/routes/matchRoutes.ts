import { Router } from 'express';

import { devStore } from '../data/devStore';

export const matchRoutes = Router();

matchRoutes.get('/', (_req, res) => {
  res.json(devStore.listMatches());
});

matchRoutes.get('/:id', (req, res) => {
  const match = devStore.getMatch(req.params.id);
  if (!match) {
    res.status(404).json({ error: true, message: 'Match not found' });
    return;
  }
  res.json(match);
});
