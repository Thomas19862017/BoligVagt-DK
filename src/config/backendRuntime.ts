// Runtime backend-konfiguration (STEP 10B-fix).
//
// src/config/backend.ts holder STANDARD-værdierne (kompileret ind). Men på en
// fysisk telefon skal base-URL være PC'ens LAN-IP, og det er rart at kunne ændre
// uden at redigere kode. Derfor kan værdierne overstyres i appen (Settings →
// Backend), gemmes i AppSettings og hydreres her ved opstart.
//
// backendApiClient læser ALTID fra disse getters, så ændringer slår igennem
// med det samme.

import { BACKEND_BASE_URL, BACKEND_ENABLED, BACKEND_TIMEOUT_MS } from './backend';

let enabled = BACKEND_ENABLED;
let baseUrl = BACKEND_BASE_URL;

/**
 * Normaliser en backend-URL: trim, tilføj http:// hvis schema mangler, og fjern
 * efterfølgende skråstreger. Så "192.168.0.33:3001" bliver til
 * "http://192.168.0.33:3001" (ellers fejler fetch på telefonen).
 */
export function normalizeBackendUrl(raw: string): string {
  let u = (raw ?? '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = `http://${u}`;
  return u.replace(/\/+$/, '');
}

export function setBackendConfig(opts: { enabled?: boolean; baseUrl?: string }): void {
  if (typeof opts.enabled === 'boolean') enabled = opts.enabled;
  if (typeof opts.baseUrl === 'string' && opts.baseUrl.trim()) {
    baseUrl = normalizeBackendUrl(opts.baseUrl);
  }
}

/** Peger backend-adressen på telefonen selv (localhost)? Så kan en fysisk telefon ikke nå PC'en. */
export function isLocalhostBackend(): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(baseUrl);
}

export function getBackendEnabled(): boolean {
  return enabled;
}

export function getBackendBaseUrl(): string {
  return baseUrl;
}

export { BACKEND_TIMEOUT_MS };
