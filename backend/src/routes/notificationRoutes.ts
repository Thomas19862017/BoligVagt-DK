import { Router } from 'express';

import { devStore } from '../data/devStore';

export const notificationRoutes = Router();

notificationRoutes.get('/', (_req, res) => {
  res.json(devStore.listNotifications());
});

notificationRoutes.patch('/:id/read', (req, res) => {
  const updated = devStore.markNotificationRead(req.params.id);
  if (!updated) {
    res.status(404).json({ error: true, message: 'Notification not found' });
    return;
  }
  res.json(updated);
});

notificationRoutes.post('/mark-all-read', (_req, res) => {
  const updated = devStore.markAllNotificationsRead();
  res.json({ ok: true, updated });
});
