// Indgang for backend-prototypen. Starter Express-serveren.
//
// Serveren lytter på 0.0.0.0, så en fysisk telefon på samme WiFi kan nå den via
// PC'ens LAN-IP (localhost virker IKKE fra telefonen – det er telefonen selv).

import os from 'os';

import { env, SERVICE_NAME, SERVICE_VERSION } from './config/env';
import { createServer } from './server';
import { logger } from './utils/logger';

/** Find PC'ens ikke-interne IPv4-adresser (LAN-IP'er), fx 192.168.0.33. */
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

// Lyt på env.HOST (default 0.0.0.0 = ALLE interfaces), ikke kun localhost.
app.listen(env.PORT, env.HOST, () => {
  const lanIps = getLanIps();
  logger.info(`${SERVICE_NAME} v${SERVICE_VERSION} lytter på ${env.HOST}:${env.PORT}`);
  logger.info(`Local:    http://localhost:${env.PORT}`);
  if (lanIps.length > 0) {
    for (const ip of lanIps) {
      logger.info(`LAN:      http://${ip}:${env.PORT}   <-- brug denne på telefonen`);
      logger.info(`Health:   http://${ip}:${env.PORT}/health`);
    }
  } else {
    logger.info('Ingen LAN-IP fundet. Find PC-IP med "ipconfig" (IPv4 Address).');
    logger.info(`Health:   http://localhost:${env.PORT}/health`);
  }
  logger.info(
    'Telefon + PC skal være på samme WiFi. Åbn LAN-URL + /health i telefonens browser for at teste.',
  );
});
