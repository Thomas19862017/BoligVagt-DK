// Auth-service (STEP 7) – FORBEREDELSE, ingen rigtig login.
//
// I dag kører appen i "guest"/lokal tilstand uden konto. Denne service findes,
// så UI'et kan vise auth-tilstand og så rigtig login senere kan tilføjes ÉT
// sted uden at ændre resten af appen.
//
// TODO (senere step):
//   * loginPlaceholder/logoutPlaceholder erstattes med rigtig auth
//     (fx Supabase Auth / e-mail + magisk link / OAuth).
//   * Ved login: tilbyd at uploade lokale drømmehuse til kontoen (se
//     docs/SYNC_STRATEGY.md).

import { AuthState } from '../types';

// I STEP 7 er der ingen rigtig session – vi er altid gæst.
const GUEST_STATE: AuthState = {
  isAuthenticated: false,
  mode: 'guest',
};

/** Returnér den nuværende auth-tilstand (altid guest i STEP 7). */
export function getAuthState(): AuthState {
  return GUEST_STATE;
}

/** Er appen i gæste-tilstand (uden login)? */
export function isGuestMode(): boolean {
  return getAuthState().mode === 'guest';
}

/**
 * Placeholder for login. Gør INTET rigtigt i STEP 7.
 * TODO: Implementér rigtig login (backend/auth-udbyder) i et senere step.
 */
export async function loginPlaceholder(): Promise<AuthState> {
  console.log('[placeholder] Login er ikke implementeret endnu. Appen kører lokalt uden konto.');
  return GUEST_STATE;
}

/**
 * Placeholder for logout. Gør INTET rigtigt i STEP 7.
 */
export async function logoutPlaceholder(): Promise<AuthState> {
  console.log('[placeholder] Logout er ikke relevant endnu – ingen aktiv session.');
  return GUEST_STATE;
}
