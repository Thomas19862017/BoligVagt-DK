// Supabase-klient (STEP 9) – OPTIONAL.
//
// Klienten oprettes kun, hvis SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY er sat.
// Ellers returneres null, og backend kører videre på devstore.
//
// VIGTIGT: Service role-nøglen må KUN bruges på backend, aldrig i appen.

import { createClient, SupabaseClient } from '@supabase/supabase-js';

import {
  isSupabaseConfigured,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
} from '../config/database';
import { logger } from '../utils/logger';

let client: SupabaseClient | null = null;

/** Hent Supabase-klienten, eller null hvis ikke konfigureret. */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    logger.info('Supabase-klient oprettet.');
  }
  return client;
}

/** Hjælper der kaster en klar fejl, hvis klienten ikke findes. */
export function requireSupabase(): SupabaseClient {
  const c = getSupabase();
  if (!c) {
    throw new Error(
      'Supabase er ikke konfigureret (mangler SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY).',
    );
  }
  return c;
}
