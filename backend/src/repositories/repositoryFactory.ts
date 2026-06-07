// Repository-factory (STEP 9).
//
// Vælger datalag ud fra BACKEND_STORE:
//   * "devstore" (default)        -> devStoreRepository (in-memory)
//   * "supabase" + konfigureret   -> supabaseRepository
//   * "supabase" men IKKE konfig. -> falder venligt tilbage til devStore (advarsel)

import { CONFIGURED_STORE, isSupabaseConfigured } from '../config/database';
import { logger } from '../utils/logger';
import { devStoreRepository } from './devStoreRepository';
import { createSupabaseRepository } from './supabaseRepository';
import { Repository, StoreType } from './types';

let cached: Repository | null = null;

export function getRepository(): Repository {
  if (cached) return cached;

  if (CONFIGURED_STORE === 'supabase') {
    if (isSupabaseConfigured()) {
      logger.info('Datalag: Supabase.');
      cached = createSupabaseRepository();
    } else {
      logger.warn(
        'BACKEND_STORE=supabase, men SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY mangler. ' +
          'Falder tilbage til devstore, så backend stadig kører.',
      );
      cached = devStoreRepository;
    }
  } else {
    cached = devStoreRepository;
  }

  return cached;
}

/** Hvilken store er FAKTISK i brug (efter evt. fallback). */
export function getActiveStoreType(): StoreType {
  return getRepository().storeType;
}
