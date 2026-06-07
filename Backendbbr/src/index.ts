// Indgang for backendbbr. Lytter på env.HOST (default 0.0.0.0), så en fysisk
// telefon på samme WiFi kan nå den via PC'ens LAN-IP.

import os from 'os';

import { env, isDatafordelerConfigured, SERVICE_NAME, SERVICE_VERSION } from './config/env';
import { createServer } from './server';
import { logger } from './utils/logger';

function getLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const ni of nets[name] ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) ips.push(ni.address);
    }
  }
  return ips;
}

const app = createServer();

app.listen(env.PORT, env.HOST, () => {
  logger.info(`${SERVICE_NAME} v${SERVICE_VERSION} lytter på ${env.HOST}:${env.PORT}`);
  logger.info(`Local:    http://localhost:${env.PORT}`);
  for (const ip of getLanIps()) {
    logger.info(`LAN:      http://${ip}:${env.PORT}   (telefon)`);
  }
  logger.info(`Health:   http://localhost:${env.PORT}/health`);
  logger.info(
    `Datafordeler-credentials sat: ${isDatafordelerConfigured() ? 'JA' : 'NEJ (udfyld backendbbr/.env)'}`,
  );
});
