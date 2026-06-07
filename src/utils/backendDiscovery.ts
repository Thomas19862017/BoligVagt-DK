// Auto-detect af backend-URL (STEP 10B/LAN-fix).
//
// Når appen kører i Expo Go via Metro, kender den dev-serverens host (fx
// "192.168.0.33:8081"). Backend kører typisk på samme PC, men på port 3001.
// Derfor kan vi GÆTTE backend-URL ved at tage Metro-host'ens IP + port 3001.
//
// Bruger expo-constants (allerede en del af Expo SDK 54). Hvis vi ikke kan
// gætte, returneres null, og brugeren skriver IP manuelt.

import Constants from 'expo-constants';

const IPV4 = /(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})/;

/** Saml mulige host-strenge fra Expo/Metro (på tværs af SDK-felter). */
function candidateHosts(): string[] {
  const c = Constants as any;
  return [
    c?.expoConfig?.hostUri,
    c?.expoGoConfig?.debuggerHost,
    c?.expoGoConfig?.hostUri,
    c?.manifest?.debuggerHost,
    c?.manifest?.hostUri,
    c?.manifest2?.extra?.expoGo?.debuggerHost,
    typeof c?.linkingUri === 'string' ? c.linkingUri : undefined,
  ].filter((v): v is string => typeof v === 'string' && v.length > 0);
}

/** Find Metro-/dev-serverens IP (fx "192.168.0.33"), eller null. */
export function getDevServerIp(): string | null {
  for (const host of candidateHosts()) {
    const m = host.match(IPV4);
    if (m) return m[1];
  }
  return null;
}

/**
 * Gæt backend-base-URL ud fra Metro-host'ens IP + given port (default 3001).
 * Returnerer null hvis IP ikke kan findes (fx tunnel/emulator).
 */
export function guessBackendBaseUrl(port = 3001): string | null {
  const ip = getDevServerIp();
  // Localhost/emulator-IP er ikke brugbart fra en fysisk telefon.
  if (!ip || ip === '127.0.0.1') return null;
  return `http://${ip}:${port}`;
}
