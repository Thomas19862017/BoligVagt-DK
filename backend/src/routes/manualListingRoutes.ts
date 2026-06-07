// POST /api/manual-listings – manuel registrering af en bolig fundet til salg.
//
// VIGTIGT: Ingen automatisk URL-parsing. Ingen scraping. Kun det klienten
// sender i request-body gemmes.

import { Router } from 'express';

import { devStore } from '../data/devStore';
import { buildManualMatch } from '../services/matchService';
import { buildDreamHomeForSaleLog } from '../services/notificationService';
import { nowIso } from '../utils/ids';

export const manualListingRoutes = Router();

manualListingRoutes.post('/', (req, res) => {
  const body = req.body ?? {};
  const dreamHome = body.dreamHomeId ? devStore.getDreamHome(body.dreamHomeId) : undefined;

  if (body.dreamHomeId && !dreamHome) {
    res.status(404).json({ error: true, message: 'Dream home not found' });
    return;
  }
  if (!dreamHome && !(body.address && String(body.address).trim())) {
    res.status(400).json({ error: true, message: 'dreamHomeId eller address er påkrævet.' });
    return;
  }

  const match = buildManualMatch({
    dreamHome,
    url: body.url,
    title: body.title,
    address: body.address,
    price: typeof body.price === 'number' ? body.price : undefined,
    livingArea: typeof body.livingArea === 'number' ? body.livingArea : undefined,
    landArea: typeof body.plotArea === 'number' ? body.plotArea : undefined,
    propertyType: body.propertyType,
    estateAgent: body.estateAgent,
    source: body.source,
    note: body.note,
  });

  devStore.addMatch(match);

  if (dreamHome) {
    const now = nowIso();
    devStore.updateDreamHome(dreamHome.id, {
      currentStatus: 'for_sale',
      lastMatchedAt: now,
      lastCheckedAt: now,
      updatedAt: now,
    });
    devStore.addNotifications([
      buildDreamHomeForSaleLog({
        label: dreamHome.displayName || `${dreamHome.street} ${dreamHome.houseNumber}`,
        address: match.address,
        dreamHomeId: dreamHome.id,
        matchId: match.id,
        listingId: match.listingId,
        manual: true,
      }),
    ]);
  }

  res.status(201).json(match);
});
