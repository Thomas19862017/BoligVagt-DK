// Database-/store-konfiguration (STEP 9).
//
// Backend kan bruge enten den lokale in-memory "devstore" (default) eller en
// Supabase/PostgreSQL-database. Supabase er OPTIONAL – hvis den ikke er sat op,
// kører backend videre på devstore uden at crashe.
//
// VIGTIGT: SUPABASE_SERVICE_ROLE_KEY er en HEMMELIG nøgle. Den må KUN ligge i
// backendens .env – ALDRIG i appen.

import dotenv from 'dotenv';

dotenv.config();

export type StoreType = 'devstore' | 'supabase';

const rawStore = (process.env.BACKEND_STORE ?? 'devstore').toLowerCase();

/** Den ØNSKEDE store fra .env (default devstore). */
export const CONFIGURED_STORE: StoreType = rawStore === 'supabase' ? 'supabase' : 'devstore';

export const SUPABASE_URL = process.env.SUPABASE_URL ?? '';
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/** Har vi de nødvendige Supabase-oplysninger? */
export function isSupabaseConfigured(): boolean {
  return SUPABASE_URL.trim().length > 0 && SUPABASE_SERVICE_ROLE_KEY.trim().length > 0;
}

/** Vises i /health: er en rigtig database konfigureret og i brug? */
export function isDatabaseConfigured(): boolean {
  return CONFIGURED_STORE === 'supabase' && isSupabaseConfigured();
}
