// Miljø-konfiguration for backendbbr. Læser fra .env hvis den findes.
//
// Credentials til Datafordeleren ligger KUN her (via .env) – aldrig i appen.

import dotenv from 'dotenv';

dotenv.config();

export const SERVICE_NAME = 'BoligVagt DK – backendbbr';
export const SERVICE_VERSION = '0.1.0';

export const env = {
  HOST: process.env.HOST ?? '0.0.0.0',
  PORT: Number(process.env.PORT ?? 3002),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  CORS_ORIGIN: process.env.CORS_ORIGIN ?? '*',
};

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
