// GET /health – viser om backendbbr kører og om Datafordeler-credentials er sat.
// Viser ALDRIG password.

import { Router } from 'express';

import { DATAFORDELER, isDatafordelerConfigured, SERVICE_NAME, SERVICE_VERSION } from '../config/env';

export const healthRoutes = Router();

healthRoutes.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: SERVICE_NAME,
    version: SERVICE_VERSION,
    dataSource: 'datafordeler-bbrpublic',
    hasDatafordelerConfig: isDatafordelerConfigured(),
    datafordelerConfigured: isDatafordelerConfigured(),
    datafordelerBaseUrl: DATAFORDELER.BBR_BASE_URL,
    datafordelerUsernameSet: DATAFORDELER.USERNAME.trim().length > 0,
    datafordelerPasswordSet: DATAFORDELER.PASSWORD.trim().length > 0, // KUN boolean, aldrig værdien
  });
});
