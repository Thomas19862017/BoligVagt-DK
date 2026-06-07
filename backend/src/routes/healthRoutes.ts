import { Router } from 'express';

import { isDatabaseConfigured } from '../config/database';
import {
  BBR,
  isAddressLookupConfigured,
  isBbrConfigured,
  SERVICE_NAME,
  SERVICE_VERSION,
} from '../config/env';
import { getActiveStoreType } from '../repositories/repositoryFactory';

export const healthRoutes = Router();

/** Hurtigt tjek af om backendbbr (live BBR-service) kan nås. */
async function pingBbrBackend(): Promise<boolean> {
  if (!BBR.BBRBBR_BASE_URL) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${BBR.BBRBBR_BASE_URL}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function bbrMode(): 'live' | 'mock' | 'disabled' {
  if (BBR.LIVE_ENABLED) return 'live';
  if (BBR.USE_MOCK) return 'mock';
  return 'disabled';
}

healthRoutes.get('/', async (_req, res) => {
  const bbrBackendReachable = BBR.LIVE_ENABLED ? await pingBbrBackend() : false;
  res.json({
    ok: true,
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    store: getActiveStoreType(),
    databaseConfigured: isDatabaseConfigured(),
    addressLookupConfigured: isAddressLookupConfigured(),
    bbrEnabled: BBR.ENABLED,
    bbrConfigured: isBbrConfigured(),
    bbrUseMock: BBR.USE_MOCK,
    bbrLiveEnabled: BBR.LIVE_ENABLED,
    bbrMode: bbrMode(),
    bbrProxyConfigured: BBR.LIVE_ENABLED && BBR.BBRBBR_BASE_URL.length > 0,
    bbrBackendUrl: BBR.BBRBBR_BASE_URL,
    bbrBackendReachable,
    bbrProvider: BBR.PROVIDER,
  });
});
