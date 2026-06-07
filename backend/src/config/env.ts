// Miljø-konfiguration for backend-prototypen.
// Læser fra .env (hvis den findes), ellers fornuftige defaults.

import dotenv from 'dotenv';

dotenv.config();

export const env = {
  // 0.0.0.0 = lyt på ALLE interfaces, så en fysisk telefon kan nå serveren via
  // PC'ens LAN-IP. Sæt aldrig til 127.0.0.1/localhost i dev (så kan telefonen ikke nå den).
  HOST: process.env.HOST ?? '0.0.0.0',
  PORT: Number(process.env.PORT ?? 3001),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? '*',
};

// Fast dev-bruger – der er INGEN rigtig auth i STEP 8.
export const DEV_USER_ID = 'dev-user-1';

// Backend-version (vises i /health).
export const SERVICE_NAME = 'BoligVagt DK Backend';
export const SERVICE_VERSION = '0.1.0';

// --- Live adresseopslag (STEP 10/10B) --------------------------------------
// Bruger offentlige danske adressedata (DAWA) – kun adresser, IKKE salgsannoncer.
//
// VIGTIGT (STEP 10B-fix): DAWA hostes nu på Dataforsyningen
// (https://api.dataforsyningen.dk). Den gamle host api.dawa.dk svarer 404.
// Vi har en primær base + indbygget fallback, så opslag er robust.
const RAW_BASE = process.env.DAWA_BASE_URL ?? 'https://api.dataforsyningen.dk';

export const ADDRESS = {
  ENABLED: (process.env.ADDRESS_LOOKUP_ENABLED ?? 'true').toLowerCase() !== 'false',
  PROVIDER: (process.env.ADDRESS_LOOKUP_PROVIDER ?? 'dawa').toLowerCase(),
  // Prøv den konfigurerede base først, dernæst kendte fallbacks.
  BASE_URLS: [RAW_BASE, 'https://api.dataforsyningen.dk', 'https://api.dawa.dk']
    .map((u) => u.replace(/\/+$/, ''))
    .filter((u, i, arr) => u.length > 0 && arr.indexOf(u) === i),
};

export function isAddressLookupConfigured(): boolean {
  return ADDRESS.ENABLED && ADDRESS.BASE_URLS.length > 0;
}

// --- BBR / offentlige ejendomsdata (STEP 10/11) -----------------------------
// BBR-data (Bygnings- og Boligregistret) kommer fra offentlige grunddata via
// Datafordeleren. Det er IKKE salgsstatus. Kører i to modes:
//   * USE_MOCK=true  -> realistiske, men opdigtede BBR-data (test af UI uden nøgle).
//   * USE_MOCK=false -> live-ready: kræver API_BASE_URL + API_KEY. Mangler de,
//                       svarer backend venligt (not_configured) – ingen crash.
// VIGTIGT: API-key/credentials ligger KUN i backend/.env – ALDRIG i appen.
export const BBR = {
  ENABLED: (process.env.BBR_ENABLED ?? 'true').toLowerCase() === 'true',
  PROVIDER: (process.env.BBR_PROVIDER ?? 'datafordeler').toLowerCase(),
  // STEP 11+: live BBR via den isolerede backendbbr-service (port 3002).
  // Når LIVE_ENABLED=true henter vi ÆGTE BBR-data; mock bruges KUN hvis
  // USE_MOCK=true (eksplicit dev-fallback). Default: live til, mock fra.
  LIVE_ENABLED: (process.env.BBR_LIVE_ENABLED ?? 'true').toLowerCase() === 'true',
  USE_MOCK: (process.env.BBR_USE_MOCK ?? 'false').toLowerCase() === 'true',
  BBRBBR_BASE_URL: (process.env.BBRBBR_BASE_URL ?? 'http://localhost:3002').replace(/\/+$/, ''),
  API_BASE_URL: process.env.BBR_API_BASE_URL ?? '',
  API_KEY: process.env.BBR_API_KEY ?? '',
};

/** Har vi rigtige live-credentials? (uafhængigt af mock). */
export function isBbrConfigured(): boolean {
  return BBR.API_BASE_URL.trim().length > 0 && BBR.API_KEY.trim().length > 0;
}

// --- Datafordeler / BBRPublic (STEP 11 – rigtig tjeneste) --------------------
// Officiel BBR-tjeneste: BBRPublic (Rest).
//   Base: https://services.datafordeler.dk/BBR/BBRPublic/1/REST
// Datafordeleren bruger username/password (tjenestebruger), IKKE en API-key.
// VIGTIGT: Disse credentials ligger KUN her i backendens .env – ALDRIG i appen.
export const DATAFORDELER = {
  BBR_BASE_URL: (
    process.env.DATAFORDELER_BBR_BASE_URL ?? 'https://services.datafordeler.dk/BBR/BBRPublic/1/REST'
  ).replace(/\/+$/, ''),
  USERNAME: process.env.DATAFORDELER_USERNAME ?? '',
  PASSWORD: process.env.DATAFORDELER_PASSWORD ?? '',
};

/** Har vi en Datafordeler-tjenestebruger (username + password)? */
export function isDatafordelerConfigured(): boolean {
  return DATAFORDELER.USERNAME.trim().length > 0 && DATAFORDELER.PASSWORD.trim().length > 0;
}
