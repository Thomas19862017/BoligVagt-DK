// Data-repository (STEP 6) – forsigtig forberedelse til senere backend.
//
// Formålet er at samle adgang til data ét sted, så appen SENERE kan skifte fra
// AsyncStorage til en backend/API uden at UI'et skal ændres fuldstændigt.
//
// I STEP 6 kalder dette lag bare storageService. Vi refaktorerer IKKE hele
// appen nu (det ville være risikabelt) – AppContext/skærme bruger fortsat
// storageService direkte. Dette er et tyndt, bagudkompatibelt lag, der viser
// retningen og kan udbygges i et senere step.
//
// TODO (senere): Skift implementeringen herunder til en backend/API-klient
// (fx Supabase/REST), så resten af appen kan blive (næsten) uændret.

import * as storage from './storageService';
import {
  AppSettings,
  BackupData,
  DreamHomeStatusHistoryItem,
  FollowedAddress,
  NotificationLogItem,
  PriceHistoryItem,
  PropertyMatch,
  PropertyPublicData,
  RepositoryMode,
  SavedSearch,
  ScanHistoryItem,
  SourceSetting,
  SyncStatus,
} from '../types';

// =============================================================================
// Backend-/sync-forberedelse (STEP 7) – KUN stubs. Ingen rigtige backendkald.
// =============================================================================
//
// Appen bruger fortsat lokal storage. Disse felter/funktioner gør det muligt
// for UI'et at vise "Backend / sync"-status og giver et klart sted at koble en
// rigtig backend på senere (se docs/README_BACKEND_PLAN.md og SYNC_STRATEGY.md).

// I dag altid "local". Kan senere blive "remote" eller "hybrid".
let repositoryMode: RepositoryMode = 'local';

/** Hent den aktuelle repository-tilstand. */
export function getRepositoryMode(): RepositoryMode {
  return repositoryMode;
}

/**
 * Skift repository-tilstand. I STEP 7 har det ingen reel effekt (vi bruger
 * altid lokal storage), men holder API'et klar til senere.
 * TODO: Når en backend findes, skal "remote"/"hybrid" route til API-klienten.
 */
export function setRepositoryMode(mode: RepositoryMode): void {
  repositoryMode = mode;
}

/** Er der konfigureret en backend? Altid false i STEP 7. */
export function isBackendConfigured(): boolean {
  // TODO: Returnér true når backend-URL/nøgler er sat op.
  return false;
}

/** Status til visning i Settings ("Backend / sync"). */
export function getSyncStatus(): SyncStatus {
  return {
    mode: repositoryMode,
    backendConfigured: isBackendConfigured(),
    message: isBackendConfigured()
      ? 'Backend er konfigureret.'
      : 'Lokal prototype – ingen backend tilkoblet endnu.',
  };
}

/**
 * Placeholder for at synkronisere med backend. Gør INTET rigtigt i STEP 7.
 * TODO: Implementér rigtig sync (upload/download + conflict resolution, se
 * docs/SYNC_STRATEGY.md) når backend findes.
 */
export async function syncNowPlaceholder(): Promise<{ ok: boolean; message: string }> {
  console.log('[placeholder] Sync er ikke implementeret endnu – appen kører lokalt.');
  return { ok: false, message: 'Backend er ikke tilkoblet endnu.' };
}

export const dataRepository = {
  // Læsning
  loadAddresses: (): Promise<FollowedAddress[]> => storage.loadAddresses(),
  loadSearches: (): Promise<SavedSearch[]> => storage.loadSearches(),
  loadMatches: (): Promise<PropertyMatch[]> => storage.loadMatches(),
  loadSettings: (): Promise<AppSettings> => storage.loadSettings(),
  loadNotificationLog: (): Promise<NotificationLogItem[]> => storage.getNotificationLog(),
  loadStatusHistory: (): Promise<DreamHomeStatusHistoryItem[]> => storage.loadStatusHistory(),
  loadPriceHistory: (): Promise<PriceHistoryItem[]> => storage.loadPriceHistory(),
  loadScanHistory: (): Promise<ScanHistoryItem[]> => storage.loadScanHistory(),
  loadSourceSettings: (): Promise<SourceSetting[]> => storage.loadSourceSettings(),

  // Skrivning
  saveAddresses: (v: FollowedAddress[]) => storage.saveAddresses(v),
  saveSearches: (v: SavedSearch[]) => storage.saveSearches(v),
  saveMatches: (v: PropertyMatch[]) => storage.saveMatches(v),
  saveSettings: (v: AppSettings) => storage.saveSettings(v),
  saveNotificationLog: (v: NotificationLogItem[]) => storage.saveNotificationLog(v),
  saveStatusHistory: (v: DreamHomeStatusHistoryItem[]) => storage.saveStatusHistory(v),
  savePriceHistory: (v: PriceHistoryItem[]) => storage.savePriceHistory(v),
  saveScanHistory: (v: ScanHistoryItem[]) => storage.saveScanHistory(v),
  saveSourceSettings: (v: SourceSetting[]) => storage.saveSourceSettings(v),

  clearAll: (): Promise<void> => storage.clearAllData(),

  /** Hent ALLE data samlet (bruges af backup/eksport). */
  async loadAll(): Promise<BackupData> {
    const [
      addresses,
      searches,
      matches,
      notificationLog,
      statusHistory,
      priceHistory,
      scanHistory,
      settings,
      sourceSettings,
    ] = await Promise.all([
      storage.loadAddresses(),
      storage.loadSearches(),
      storage.loadMatches(),
      storage.getNotificationLog(),
      storage.loadStatusHistory(),
      storage.loadPriceHistory(),
      storage.loadScanHistory(),
      storage.loadSettings(),
      storage.loadSourceSettings(),
    ]);
    const propertyPublicData = await storage.loadPropertyPublicData();
    return {
      addresses,
      searches,
      matches,
      notificationLog,
      statusHistory,
      priceHistory,
      scanHistory,
      settings,
      sourceSettings,
      propertyPublicData,
    };
  },

  /** Skriv ALLE data (bruges ved import – erstatter eksisterende). */
  async saveAll(data: BackupData): Promise<void> {
    await Promise.all([
      storage.saveAddresses(data.addresses),
      storage.saveSearches(data.searches),
      storage.saveMatches(data.matches),
      storage.saveNotificationLog(data.notificationLog),
      storage.saveStatusHistory(data.statusHistory),
      storage.savePriceHistory(data.priceHistory),
      storage.saveScanHistory(data.scanHistory),
      storage.saveSettings(data.settings),
      storage.saveSourceSettings(data.sourceSettings),
      storage.savePropertyPublicData(data.propertyPublicData ?? []),
    ]);
  },

  loadPropertyPublicData: (): Promise<PropertyPublicData[]> => storage.loadPropertyPublicData(),
  savePropertyPublicData: (v: PropertyPublicData[]) => storage.savePropertyPublicData(v),
};
