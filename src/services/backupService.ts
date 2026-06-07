// Backup/eksport/import af lokal appdata (STEP 6).
//
// Alle data gemmes lokalt på enheden. Her kan brugeren eksportere alt som JSON
// (til en sikkerhedskopi) og importere det igen. Ingen backend involveret.
//
// Import ERSTATTER de lokale data (simpel, forudsigelig strategi).

import {
  AppSettings,
  BackupData,
  BackupFile,
  DreamHomeStatusHistoryItem,
  FollowedAddress,
  NotificationLogItem,
  PriceHistoryItem,
  PropertyMatch,
  PropertyPublicData,
  SavedSearch,
  ScanHistoryItem,
  SourceSetting,
} from '../types';
import { buildAddressKey } from '../utils/text';
import { dataRepository } from './dataRepository';
import { DEFAULT_SETTINGS } from './storageService';

export const BACKUP_VERSION = 1;
const APP_NAME = 'BoligVagt DK';

/** Saml alle lokale data i en backup-fil. */
export async function createBackupExport(): Promise<BackupFile> {
  const data = await dataRepository.loadAll();
  return {
    version: BACKUP_VERSION,
    appName: APP_NAME,
    exportedAt: new Date().toISOString(),
    data,
  };
}

/** Eksport som pæn JSON-streng. */
export async function createBackupJson(): Promise<string> {
  const file = await createBackupExport();
  return JSON.stringify(file, null, 2);
}

interface ValidationResult {
  ok: boolean;
  error?: string;
  file?: BackupFile;
}

/** Sikker hjælper: returnér array hvis det er et array, ellers tom liste. */
function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * Validér en JSON-streng som backup. Crasher ALDRIG – returnerer en venlig
 * fejl ved forkert format. Manglende lister bliver til tomme lister.
 */
export function validateBackupData(json: string): ValidationResult {
  let parsed: any;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'Teksten er ikke gyldig JSON.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Backup-filen har et forkert format.' };
  }
  if (!parsed.data || typeof parsed.data !== 'object') {
    return { ok: false, error: 'Backup-filen mangler et "data"-felt.' };
  }

  const d = parsed.data;
  const settings: AppSettings =
    d.settings && typeof d.settings === 'object'
      ? { ...DEFAULT_SETTINGS, ...d.settings }
      : DEFAULT_SETTINGS;

  const data: BackupData = {
    addresses: asArray<FollowedAddress>(d.addresses),
    searches: asArray<SavedSearch>(d.searches),
    matches: asArray<PropertyMatch>(d.matches),
    notificationLog: asArray<NotificationLogItem>(d.notificationLog),
    statusHistory: asArray<DreamHomeStatusHistoryItem>(d.statusHistory),
    priceHistory: asArray<PriceHistoryItem>(d.priceHistory),
    scanHistory: asArray<ScanHistoryItem>(d.scanHistory),
    settings,
    sourceSettings: asArray<SourceSetting>(d.sourceSettings),
    propertyPublicData: asArray<PropertyPublicData>(d.propertyPublicData),
  };

  const file: BackupFile = {
    version: typeof parsed.version === 'number' ? parsed.version : BACKUP_VERSION,
    appName: typeof parsed.appName === 'string' ? parsed.appName : APP_NAME,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : '',
    data,
  };

  return { ok: true, file };
}

/** Kort menneskelig opsummering af en backup (til bekræftelse før import). */
export function getBackupSummary(file: BackupFile): string {
  const d = file.data;
  return (
    `Drømmehuse: ${d.addresses.length}\n` +
    `Søgninger: ${d.searches.length}\n` +
    `Matches: ${d.matches.length}\n` +
    `Notifikationer: ${d.notificationLog.length}\n` +
    `Statushistorik: ${d.statusHistory.length}\n` +
    `Prishistorik: ${d.priceHistory.length}\n` +
    `Scan-historik: ${d.scanHistory.length}\n` +
    `Ejendomsdata (BBR): ${d.propertyPublicData?.length ?? 0}` +
    (file.exportedAt ? `\nEksporteret: ${file.exportedAt}` : '')
  );
}

/** Skriv importerede data til lokal storage (ERSTATTER eksisterende). */
export async function importBackupData(file: BackupFile): Promise<void> {
  await dataRepository.saveAll(file.data);
}

// =============================================================================
// STEP 7: Flet/merge-import
// =============================================================================

/** ISO-dato -> tal (til at sammenligne hvad der er nyest). 0 hvis ukendt. */
function recency(value?: string): number {
  if (!value) return 0;
  const t = Date.parse(value);
  return isNaN(t) ? 0 : t;
}

/**
 * Flet to lister: behold lokale, tilføj nye fra import, og opdatér hvis
 * importens version er nyere (efter getUpdated). getKey bruges til at undgå
 * dubletter på indhold (fx normalizedKey/dedupeKey) på tværs af forskellige id'er.
 */
function mergeList<T>(
  local: T[],
  incoming: T[],
  getId: (t: T) => string,
  getUpdated?: (t: T) => string | undefined,
  getKey?: (t: T) => string | undefined,
): T[] {
  const byId = new Map<string, T>();
  const keyToId = new Map<string, string>();
  for (const item of local) {
    byId.set(getId(item), item);
    const k = getKey?.(item);
    if (k) keyToId.set(k, getId(item));
  }
  for (const item of incoming) {
    const id = getId(item);
    if (byId.has(id)) {
      // Samme id: nyeste updatedAt vinder (ellers behold lokal).
      if (getUpdated) {
        const localItem = byId.get(id)!;
        if (recency(getUpdated(item)) > recency(getUpdated(localItem))) {
          byId.set(id, item);
        }
      }
      continue;
    }
    // Dublet på indhold (andet id, samme nøgle) -> behold lokal, spring over.
    const k = getKey?.(item);
    if (k && keyToId.has(k)) continue;
    if (k) keyToId.set(k, id);
    byId.set(id, item);
  }
  return Array.from(byId.values());
}

/** Er BBR-data ægte live-data (vs. mock)? */
function isLiveBbr(p: PropertyPublicData): boolean {
  return p.source === 'datafordeler_bbr' || p.provider === 'datafordeler';
}

/**
 * Flet BBR-data pr. drømmehus. Regler:
 *   - findes kun ét sted: tilføj
 *   - live-data vinder over mockdata
 *   - ellers: nyeste fetchedAt vinder
 *   - mangler fetchedAt: behold lokal
 */
function mergePropertyData(
  current: PropertyPublicData[],
  incoming: PropertyPublicData[],
): PropertyPublicData[] {
  const key = (p: PropertyPublicData) => p.dreamHomeId ?? p.id;
  const byKey = new Map<string, PropertyPublicData>();
  for (const p of current) byKey.set(key(p), p);
  for (const inc of incoming) {
    const k = key(inc);
    const loc = byKey.get(k);
    if (!loc) {
      byKey.set(k, inc);
      continue;
    }
    const locLive = isLiveBbr(loc);
    const incLive = isLiveBbr(inc);
    const locTrace = !!loc.lookupTrace;
    const incTrace = !!inc.lookupTrace;
    if (locLive !== incLive) {
      byKey.set(k, locLive ? loc : inc); // live vinder over mock
    } else if (locTrace !== incTrace) {
      byKey.set(k, incTrace ? inc : loc); // data MED trace vinder over uden
    } else if (recency(inc.fetchedAt) > recency(loc.fetchedAt)) {
      byKey.set(k, inc); // nyeste vinder
    }
    // ellers behold lokal (inkl. når fetchedAt mangler)
  }
  return Array.from(byKey.values());
}

/**
 * Flet en importeret backup med de nuværende lokale data.
 * Regler: nye id'er tilføjes, nyere updatedAt vinder, indholds-dubletter undgås.
 * Indstillinger og datakilde-valg beholdes lokalt ved flet.
 */
export function mergeBackupData(current: BackupData, incoming: BackupData): BackupData {
  const notificationLog = mergeList(
    current.notificationLog,
    incoming.notificationLog,
    (n) => n.id,
    (n) => n.createdAt,
  ).sort((a, b) => recency(b.createdAt) - recency(a.createdAt));

  return {
    addresses: mergeList(
      current.addresses,
      incoming.addresses,
      (a) => a.id,
      (a) => a.updatedAt,
      (a) => a.normalizedKey || buildAddressKey(a.street, a.houseNumber, a.postalCode),
    ),
    searches: mergeList(current.searches, incoming.searches, (s) => s.id, (s) => s.updatedAt),
    matches: mergeList(
      current.matches,
      incoming.matches,
      (m) => m.id,
      (m) => m.lastSeenAt,
      (m) => m.dedupeKey || `${m.listingId}|${m.matchedType}|${m.matchedRefId}`,
    ),
    notificationLog,
    statusHistory: mergeList(current.statusHistory, incoming.statusHistory, (x) => x.id),
    priceHistory: mergeList(current.priceHistory, incoming.priceHistory, (x) => x.id),
    scanHistory: mergeList(current.scanHistory, incoming.scanHistory, (x) => x.id),
    // Ved flet beholder vi de lokale indstillinger og datakilde-valg.
    settings: current.settings,
    sourceSettings:
      current.sourceSettings.length > 0 ? current.sourceSettings : incoming.sourceSettings,
    propertyPublicData: mergePropertyData(
      current.propertyPublicData ?? [],
      incoming.propertyPublicData ?? [],
    ),
  };
}

/** Flet en importeret backup ind i de lokale data og gem resultatet. */
export async function importBackupMerged(file: BackupFile): Promise<void> {
  const current = await dataRepository.loadAll();
  const merged = mergeBackupData(current, file.data);
  await dataRepository.saveAll(merged);
}

/** Ryd alle lokale data. */
export async function clearAllLocalData(): Promise<void> {
  await dataRepository.clearAll();
}
