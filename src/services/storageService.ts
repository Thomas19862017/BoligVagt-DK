// Lokal datalagring for STEP 1.
//
// Vi bruger AsyncStorage (simpel key/value-lagring på enheden). Alt gemmes
// lokalt på telefonen. Senere kan dette laget skiftes ud med en rigtig
// backend/database UDEN at skærmene skal ændres – de kalder kun funktionerne
// herunder.

import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  AppSettings,
  DreamHomeStatusHistoryItem,
  FollowedAddress,
  NotificationLogItem,
  PriceHistoryItem,
  PropertyMatch,
  PropertyPublicData,
  SavedSearch,
  ScanHistoryItem,
  ScanResult,
  SourceSetting,
} from '../types';

// Nøgler i AsyncStorage. Prefix gør dem nemme at finde og rydde.
const KEYS = {
  addresses: 'boligvagt:addresses',
  searches: 'boligvagt:searches',
  matches: 'boligvagt:matches',
  settings: 'boligvagt:settings',
  sources: 'boligvagt:sources', // STEP 2: datakilde-indstillinger
  lastScan: 'boligvagt:lastScan', // STEP 2: seneste scan-resultat
  scanHistory: 'boligvagt:scanHistory', // STEP 3: scan-historik
  notificationLog: 'boligvagt:notificationLog', // STEP 5: notifikationshistorik
  statusHistory: 'boligvagt:statusHistory', // STEP 5: drømmehus-statushistorik
  priceHistory: 'boligvagt:priceHistory', // STEP 5: prishistorik
  propertyData: 'boligvagt:propertyPublicData', // STEP 11: BBR/ejendomsdata pr. drømmehus
} as const;

/** Hvor mange scan-resultater vi gemmer i historikken. */
export const SCAN_HISTORY_LIMIT = 10;
/** Hvor mange notifikationer vi gemmer. */
export const NOTIFICATION_LOG_LIMIT = 100;
/** Hvor mange statusændringer vi gemmer. */
export const STATUS_HISTORY_LIMIT = 200;
/** Hvor mange prisændringer vi gemmer. */
export const PRICE_HISTORY_LIMIT = 200;

/** Standard-indstillinger, hvis intet er gemt endnu. */
export const DEFAULT_SETTINGS: AppSettings = {
  notifications: {
    push: false,
    mail: false,
    dailyDigest: false,
  },
  openAiApiKey: '',
  appVersion: '1.0.0 (APK preview)',
  scanScenario: 'normal',
  // Standard for en frisk installation/APK: backend slået til og peget på PC'ens
  // LAN-IP. Kan ændres i Indstillinger → Backend (gemmes og overstyrer dette).
  backendEnabled: true,
  backendBaseUrl: 'http://192.168.0.33:3001',
  autoFetchBbr: true,
};

// --- Generelle hjælpere ------------------------------------------------------

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.warn(`Kunne ikke læse "${key}":`, error);
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn(`Kunne ikke gemme "${key}":`, error);
  }
}

// --- Fulgte adresser ---------------------------------------------------------

export async function loadAddresses(): Promise<FollowedAddress[]> {
  return readJson<FollowedAddress[]>(KEYS.addresses, []);
}

export async function saveAddresses(addresses: FollowedAddress[]): Promise<void> {
  await writeJson(KEYS.addresses, addresses);
}

// --- Søgninger ---------------------------------------------------------------

export async function loadSearches(): Promise<SavedSearch[]> {
  return readJson<SavedSearch[]>(KEYS.searches, []);
}

export async function saveSearches(searches: SavedSearch[]): Promise<void> {
  await writeJson(KEYS.searches, searches);
}

// --- Matches -----------------------------------------------------------------

export async function loadMatches(): Promise<PropertyMatch[]> {
  return readJson<PropertyMatch[]>(KEYS.matches, []);
}

export async function saveMatches(matches: PropertyMatch[]): Promise<void> {
  await writeJson(KEYS.matches, matches);
}

// --- Indstillinger -----------------------------------------------------------

export async function loadSettings(): Promise<AppSettings> {
  const stored = await readJson<Partial<AppSettings>>(KEYS.settings, {});
  // Flet med standard, så nye felter altid har en værdi.
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    notifications: {
      ...DEFAULT_SETTINGS.notifications,
      ...(stored.notifications ?? {}),
    },
  };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await writeJson(KEYS.settings, settings);
}

// --- Datakilde-indstillinger (STEP 2) ---------------------------------------
// Lokalt gemte til/fra + mode pr. kilde. Klar til senere admin-UI.

export async function loadSourceSettings(): Promise<SourceSetting[]> {
  return readJson<SourceSetting[]>(KEYS.sources, []);
}

export async function saveSourceSettings(settings: SourceSetting[]): Promise<void> {
  await writeJson(KEYS.sources, settings);
}

// --- Seneste scan-resultat (STEP 2) -----------------------------------------

export async function loadLastScan(): Promise<ScanResult | null> {
  return readJson<ScanResult | null>(KEYS.lastScan, null);
}

export async function saveLastScan(result: ScanResult): Promise<void> {
  await writeJson(KEYS.lastScan, result);
}

// --- Scan-historik (STEP 3) -------------------------------------------------
// Gemmer de seneste SCAN_HISTORY_LIMIT scanninger (nyeste først).

export async function loadScanHistory(): Promise<ScanHistoryItem[]> {
  return readJson<ScanHistoryItem[]>(KEYS.scanHistory, []);
}

export async function saveScanHistory(history: ScanHistoryItem[]): Promise<void> {
  await writeJson(KEYS.scanHistory, history.slice(0, SCAN_HISTORY_LIMIT));
}

// --- Notifikationshistorik (STEP 5) -----------------------------------------
// Gemmer de seneste NOTIFICATION_LOG_LIMIT notifikationer (nyeste først).

export async function getNotificationLog(): Promise<NotificationLogItem[]> {
  return readJson<NotificationLogItem[]>(KEYS.notificationLog, []);
}

export async function saveNotificationLog(log: NotificationLogItem[]): Promise<void> {
  await writeJson(KEYS.notificationLog, log.slice(0, NOTIFICATION_LOG_LIMIT));
}

/** Tilføj flere notifikationer (nyeste først) og returnér den opdaterede log. */
export async function addNotificationLogItems(
  items: NotificationLogItem[],
): Promise<NotificationLogItem[]> {
  const log = await getNotificationLog();
  const next = [...items, ...log].slice(0, NOTIFICATION_LOG_LIMIT);
  await saveNotificationLog(next);
  return next;
}

/** Tilføj én notifikation og returnér den opdaterede log. */
export async function addNotificationLogItem(
  item: NotificationLogItem,
): Promise<NotificationLogItem[]> {
  return addNotificationLogItems([item]);
}

export async function markNotificationAsRead(id: string): Promise<NotificationLogItem[]> {
  const log = await getNotificationLog();
  const next = log.map((n) => (n.id === id ? { ...n, read: true } : n));
  await saveNotificationLog(next);
  return next;
}

export async function markAllNotificationsAsRead(): Promise<NotificationLogItem[]> {
  const log = await getNotificationLog();
  const next = log.map((n) => ({ ...n, read: true }));
  await saveNotificationLog(next);
  return next;
}

export async function clearNotificationLog(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.notificationLog);
}

// --- Drømmehus-statushistorik (STEP 5) --------------------------------------

export async function loadStatusHistory(): Promise<DreamHomeStatusHistoryItem[]> {
  return readJson<DreamHomeStatusHistoryItem[]>(KEYS.statusHistory, []);
}

export async function saveStatusHistory(items: DreamHomeStatusHistoryItem[]): Promise<void> {
  await writeJson(KEYS.statusHistory, items.slice(0, STATUS_HISTORY_LIMIT));
}

/** Tilføj flere statusændringer (nyeste først) og returnér den opdaterede liste. */
export async function addStatusHistoryItems(
  items: DreamHomeStatusHistoryItem[],
): Promise<DreamHomeStatusHistoryItem[]> {
  if (items.length === 0) return loadStatusHistory();
  const history = await loadStatusHistory();
  const next = [...items, ...history].slice(0, STATUS_HISTORY_LIMIT);
  await saveStatusHistory(next);
  return next;
}

// --- Prishistorik (STEP 5) ---------------------------------------------------

export async function loadPriceHistory(): Promise<PriceHistoryItem[]> {
  return readJson<PriceHistoryItem[]>(KEYS.priceHistory, []);
}

export async function savePriceHistory(items: PriceHistoryItem[]): Promise<void> {
  await writeJson(KEYS.priceHistory, items.slice(0, PRICE_HISTORY_LIMIT));
}

export async function addPriceHistoryItems(
  items: PriceHistoryItem[],
): Promise<PriceHistoryItem[]> {
  if (items.length === 0) return loadPriceHistory();
  const history = await loadPriceHistory();
  const next = [...items, ...history].slice(0, PRICE_HISTORY_LIMIT);
  await savePriceHistory(next);
  return next;
}

// --- BBR / offentlige ejendomsdata (STEP 11) --------------------------------
// Gemmer ét sæt ejendomsdata pr. drømmehus (seneste opslag vinder).

export async function loadPropertyPublicData(): Promise<PropertyPublicData[]> {
  return readJson<PropertyPublicData[]>(KEYS.propertyData, []);
}

export async function savePropertyPublicData(items: PropertyPublicData[]): Promise<void> {
  await writeJson(KEYS.propertyData, items);
}

/** Indsæt/erstat ejendomsdata for ét drømmehus og returnér den opdaterede liste. */
export async function upsertPropertyPublicData(
  item: PropertyPublicData,
): Promise<PropertyPublicData[]> {
  const all = await loadPropertyPublicData();
  const next = all.filter((p) => p.dreamHomeId !== item.dreamHomeId);
  next.unshift(item);
  await savePropertyPublicData(next);
  return next;
}

// --- Nulstil ----------------------------------------------------------------

/** Rydder al lokal testdata (adresser, søgninger, matches og indstillinger). */
export async function clearAllData(): Promise<void> {
  await AsyncStorage.multiRemove([
    KEYS.addresses,
    KEYS.searches,
    KEYS.matches,
    KEYS.settings,
    KEYS.sources,
    KEYS.lastScan,
    KEYS.scanHistory,
    KEYS.notificationLog,
    KEYS.statusHistory,
    KEYS.priceHistory,
    KEYS.propertyData,
  ]);
}
