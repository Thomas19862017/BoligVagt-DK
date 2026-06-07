// Backend-konfiguration for appen (STEP 8, opdateret til APK-test).
//
// VIGTIGT: Appen afhænger IKKE af backenden – uden den falder adresseopslag
// tilbage på lokalt DAWA-opslag, og BBR/Find-nær-mig er bare ikke tilgængelige.
// Disse værdier er STANDARD (kompileret ind) og bruges ved en frisk installation.
// De kan altid ændres i appen under Indstillinger → Backend (gemmes i AppSettings
// og overstyrer disse defaults runtime).

// Slå til/fra om appen overhovedet må forsøge at kontakte backenden.
// Slået TIL som standard, så en frisk APK kan nå den lokale backend uden ekstra
// opsætning (PC'en skal køre backend + backendbbr på samme wifi).
export const BACKEND_ENABLED = true;

// Backend-adresse.
//   * I en emulator/web kan "localhost" virke.
//   * På en FYSISK telefon skal base URL være PC'ens lokale IP på samme wifi,
//     fx http://192.168.x.x:3001 (localhost på telefonen er telefonen selv).
//   * Skift dette i Indstillinger, hvis PC'ens IP ændrer sig.
export const BACKEND_BASE_URL = 'http://192.168.0.33:3001';

// Timeout for backend-kald (ms), så appen ikke hænger ved manglende svar.
export const BACKEND_TIMEOUT_MS = 5000;
