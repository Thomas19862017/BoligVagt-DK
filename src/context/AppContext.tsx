// Delt app-state for BoligVagt DK.
//
// Holder adresser, søgninger, matches, indstillinger, datakilde-tilstand og
// seneste scan-resultat ét sted og giver skærmene funktioner til at arbejde
// med dem. Alt skrives også til lokal storage, så det overlever genstart.
//
// Når vi senere får en backend, er det primært funktionerne her, der ændres –
// skærmene kan stort set blive uændrede.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';

import {
  createBackupJson,
  importBackupData,
  importBackupMerged,
  validateBackupData,
} from '../services/backupService';
import { getBackendEnabled, setBackendConfig } from '../config/backendRuntime';
import { bbrLookupByAddressBackend } from '../services/backendApiClient';
import { dataRepository } from '../services/dataRepository';
import { evaluateDreamHomes, runScan } from '../services/matchEngine';
import {
  buildManualMatchLogItem,
  buildPriceChangeLogItem,
  buildScanCompletedLogItem,
  buildSystemLogItem,
  DreamHomeAlert,
  fallbackToAlertIfNotificationsUnavailable,
  notifyDreamHomeForSale,
  notifyDreamHomeRegistered,
  notifyNewMatches,
  notifyScanCompleted,
  requestNotificationPermissions,
} from '../services/notificationService';
import * as storage from '../services/storageService';
import { setBoligsidenScenario } from '../sources/boligsidenSource';
import {
  fetchAllListingsFromEnabledSources,
  getSourceStates,
  hasEnabledSources,
  initSourceSettings,
  setSourceEnabled as registrySetSourceEnabled,
  SourceState,
} from '../sources/sourceRegistry';
import {
  AppSettings,
  DREAM_STATUS_LABELS,
  DreamHomeStatusHistoryItem,
  DreamStatus,
  FollowedAddress,
  ImportMode,
  ManualListingInput,
  NotificationLogItem,
  PriceHistoryItem,
  PropertyMatch,
  PropertyPublicData,
  SavedSearch,
  ScanHistoryItem,
  ScanResult,
} from '../types';
import { dreamAddressLine, dreamChannels, dreamDisplayName, dreamStatus } from '../utils/dreamHome';
import { generateId } from '../utils/id';
import { buildAddressKey } from '../utils/text';

interface AppContextValue {
  // Data
  addresses: FollowedAddress[];
  searches: SavedSearch[];
  matches: PropertyMatch[];
  settings: AppSettings;
  lastScan: ScanResult | null;
  scanHistory: ScanHistoryItem[];
  notificationLog: NotificationLogItem[];
  statusHistory: DreamHomeStatusHistoryItem[];
  unreadNotifications: number;
  sourceStates: SourceState[];
  loading: boolean;
  scanning: boolean;

  // Adresser
  addAddress: (data: Omit<FollowedAddress, 'id' | 'createdAt'>) => Promise<string>;
  updateAddress: (id: string, data: Partial<FollowedAddress>) => Promise<void>;
  deleteAddress: (id: string) => Promise<void>;
  toggleAddressActive: (id: string) => Promise<void>;

  // Søgninger
  addSearch: (data: Omit<SavedSearch, 'id' | 'createdAt'>) => Promise<void>;
  updateSearch: (id: string, data: Partial<SavedSearch>) => Promise<void>;
  deleteSearch: (id: string) => Promise<void>;
  toggleSearchActive: (id: string) => Promise<void>;

  // Indstillinger + kilder
  updateSettings: (data: Partial<AppSettings>) => Promise<void>;
  setSourceEnabled: (sourceId: string, enabled: boolean) => Promise<void>;

  // Notifikationer
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  clearNotifications: () => Promise<void>;

  // Manuel registrering + backup (STEP 6/7)
  registerManualMatch: (input: ManualListingInput) => Promise<void>;
  exportBackupJson: () => Promise<string>;
  importBackupJson: (
    json: string,
    mode?: ImportMode,
  ) => Promise<{ ok: boolean; error?: string }>;

  // BBR / offentlige ejendomsdata (STEP 11/12)
  propertyData: PropertyPublicData[];
  bbrErrors: Record<string, string>; // seneste fejl pr. drømmehus-id
  getPropertyPublicDataForDreamHome: (dreamHomeId: string) => PropertyPublicData | undefined;
  fetchAndSaveBbrForDreamHome: (dreamHomeId: string) => Promise<BbrFetchResult>;
  updateAllBbr: (opts?: BbrUpdateOptions) => Promise<BbrBulkResult>;
  setPrimaryBuildingOverride: (dreamHomeId: string, buildingId: string | null) => Promise<void>;
  autoFetchBbrForDreamHome: (dreamHomeId: string) => Promise<BbrAutoFetchResult>;

  // Scan + nulstil
  runTestScan: () => Promise<ScanResult>;
  resetAllData: () => Promise<void>;
}

/** Resultat af at hente/gemme BBR-data for et drømmehus. */
export interface BbrFetchResult {
  ok: boolean;
  status: 'available' | 'not_configured' | 'not_found' | 'error' | 'disabled';
  message?: string;
  data?: PropertyPublicData;
}

export type BbrProgress = (done: number, total: number, current: string) => void;

/** Valg for "Opdater ejendomsdata for alle". */
export interface BbrUpdateOptions {
  force?: boolean; // ignorér friskhed (tving opdatering)
  onProgress?: BbrProgress;
}

/** Resultat af "Opdater ejendomsdata for alle". */
export interface BbrBulkResult {
  ok: boolean;
  updated: number;
  skipped: number;
  failed: number;
  errors: string[];
}

/** Resultat af auto-hent af BBR efter gemt drømmehus. */
export interface BbrAutoFetchResult {
  attempted: boolean;
  ok: boolean;
  status: 'done' | 'fresh' | 'skipped' | 'no_backend' | 'inflight' | 'error' | string;
  message?: string;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

/** Sørg for at en adresse altid har normalizedKey + updatedAt sat. */
function withAddressKey(addr: FollowedAddress): FollowedAddress {
  return {
    ...addr,
    normalizedKey: buildAddressKey(addr.street, addr.houseNumber, addr.postalCode),
    updatedAt: new Date().toISOString(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [addresses, setAddresses] = useState<FollowedAddress[]>([]);
  // Altid-opdateret reference til seneste adresser, så fx auto-BBR kan finde et
  // netop tilføjet drømmehus med det samme (React-state opdateres asynkront).
  const addressesRef = useRef<FollowedAddress[]>([]);
  const [searches, setSearches] = useState<SavedSearch[]>([]);
  const [matches, setMatches] = useState<PropertyMatch[]>([]);
  const [settings, setSettings] = useState<AppSettings>(storage.DEFAULT_SETTINGS);
  const [lastScan, setLastScan] = useState<ScanResult | null>(null);
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);
  const [notificationLog, setNotificationLog] = useState<NotificationLogItem[]>([]);
  const [statusHistory, setStatusHistory] = useState<DreamHomeStatusHistoryItem[]>([]);
  const [propertyData, setPropertyData] = useState<PropertyPublicData[]>([]);
  const [bbrErrors, setBbrErrors] = useState<Record<string, string>>({});
  const [sourceStates, setSourceStates] = useState<SourceState[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  // Indlæs alt fra lokal storage ved opstart.
  useEffect(() => {
    (async () => {
      await initSourceSettings(); // hydrér kilde-til/fra før vi læser tilstand
      const [a, s, m, set, scan, history, notifLog, statusHist, propData] = await Promise.all([
        storage.loadAddresses(),
        storage.loadSearches(),
        storage.loadMatches(),
        storage.loadSettings(),
        storage.loadLastScan(),
        storage.loadScanHistory(),
        storage.getNotificationLog(),
        storage.loadStatusHistory(),
        storage.loadPropertyPublicData(),
      ]);
      setAddresses(a);
      addressesRef.current = a;
      setSearches(s);
      setMatches(m);
      setSettings(set);
      setLastScan(scan);
      setScanHistory(history);
      setNotificationLog(notifLog);
      setStatusHistory(statusHist);
      setPropertyData(propData);
      setSourceStates(getSourceStates());
      setLoading(false);
    })();
  }, []);

  // Hold backend-runtime (enabled + base URL) i sync med indstillingerne, så
  // ændringer i Settings slår igennem i backendApiClient med det samme.
  useEffect(() => {
    setBackendConfig({
      enabled: settings.backendEnabled,
      baseUrl: settings.backendBaseUrl,
    });
  }, [settings.backendEnabled, settings.backendBaseUrl]);

  // Hold addressesRef i sync uanset hvilken vej `addresses` ændres (scan, import,
  // manuel registrering osv.).
  useEffect(() => {
    addressesRef.current = addresses;
  }, [addresses]);

  // --- Adresser --------------------------------------------------------------

  const persistAddresses = useCallback(async (next: FollowedAddress[]) => {
    addressesRef.current = next; // synkron, så fx auto-BBR straks ser ændringen
    setAddresses(next);
    await storage.saveAddresses(next);
  }, []);

  const addAddress: AppContextValue['addAddress'] = useCallback(
    async (data) => {
      const now = new Date().toISOString();
      const item: FollowedAddress = withAddressKey({
        ...data,
        id: generateId('addr'),
        createdAt: now,
      });
      await persistAddresses([...addresses, item]);
      return item.id;
    },
    [addresses, persistAddresses],
  );

  const updateAddress: AppContextValue['updateAddress'] = useCallback(
    async (id, data) => {
      await persistAddresses(
        addresses.map((a) => (a.id === id ? withAddressKey({ ...a, ...data }) : a)),
      );
    },
    [addresses, persistAddresses],
  );

  const deleteAddress: AppContextValue['deleteAddress'] = useCallback(
    async (id) => {
      await persistAddresses(addresses.filter((a) => a.id !== id));
    },
    [addresses, persistAddresses],
  );

  const toggleAddressActive: AppContextValue['toggleAddressActive'] = useCallback(
    async (id) => {
      await persistAddresses(
        addresses.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
      );
    },
    [addresses, persistAddresses],
  );

  // STEP 13: Patch felter på en adresse (uden at ændre normalizedKey). Bruger
  // funktionel setState, så sekventielle BBR-opdateringer ikke overskriver hinanden.
  const patchAddress = useCallback(async (id: string, patch: Partial<FollowedAddress>) => {
    let nextArr: FollowedAddress[] = [];
    setAddresses((prev) => {
      nextArr = prev.map((a) => (a.id === id ? { ...a, ...patch } : a));
      return nextArr;
    });
    addressesRef.current = nextArr;
    await storage.saveAddresses(nextArr);
  }, []);

  // --- Søgninger -------------------------------------------------------------

  const persistSearches = useCallback(async (next: SavedSearch[]) => {
    setSearches(next);
    await storage.saveSearches(next);
  }, []);

  const addSearch: AppContextValue['addSearch'] = useCallback(
    async (data) => {
      const now = new Date().toISOString();
      const item: SavedSearch = {
        ...data,
        id: generateId('search'),
        createdAt: now,
        updatedAt: now,
      };
      await persistSearches([...searches, item]);
    },
    [searches, persistSearches],
  );

  const updateSearch: AppContextValue['updateSearch'] = useCallback(
    async (id, data) => {
      await persistSearches(
        searches.map((s) =>
          s.id === id ? { ...s, ...data, updatedAt: new Date().toISOString() } : s,
        ),
      );
    },
    [searches, persistSearches],
  );

  const deleteSearch: AppContextValue['deleteSearch'] = useCallback(
    async (id) => {
      await persistSearches(searches.filter((s) => s.id !== id));
    },
    [searches, persistSearches],
  );

  const toggleSearchActive: AppContextValue['toggleSearchActive'] = useCallback(
    async (id) => {
      await persistSearches(
        searches.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
      );
    },
    [searches, persistSearches],
  );

  // --- Indstillinger + kilder ------------------------------------------------

  const updateSettings: AppContextValue['updateSettings'] = useCallback(
    async (data) => {
      const next: AppSettings = {
        ...settings,
        ...data,
        notifications: {
          ...settings.notifications,
          ...(data.notifications ?? {}),
        },
      };
      setSettings(next);
      await storage.saveSettings(next);
    },
    [settings],
  );

  const setSourceEnabled: AppContextValue['setSourceEnabled'] = useCallback(
    async (sourceId, enabled) => {
      await registrySetSourceEnabled(sourceId, enabled);
      setSourceStates(getSourceStates());
    },
    [],
  );

  // --- BBR / offentlige ejendomsdata (STEP 11) -------------------------------

  const getPropertyPublicDataForDreamHome = useCallback(
    (dreamHomeId: string): PropertyPublicData | undefined =>
      propertyData.find((p) => p.dreamHomeId === dreamHomeId),
    [propertyData],
  );

  const fetchAndSaveBbrForDreamHome: AppContextValue['fetchAndSaveBbrForDreamHome'] = useCallback(
    async (dreamHomeId) => {
      // Brug referencen (ikke state-closure), så et NETOP tilføjet drømmehus findes.
      const home = addressesRef.current.find((a) => a.id === dreamHomeId);
      if (!home) {
        return { ok: false, status: 'error', message: 'Drømmehus ikke fundet.' };
      }
      if (!getBackendEnabled()) {
        return {
          ok: false,
          status: 'error',
          message: 'Ejendomsdata kræver backend. Slå backend til i Indstillinger.',
        };
      }
      const now = new Date().toISOString();
      const res = await bbrLookupByAddressBackend({
        dreamHomeId,
        officialAddressId: home.officialAddressId,
        husnummerId: home.husnummerId, // STEP 13: brug cached nøgle hvis kendt
        streetName: home.street,
        houseNumber: home.houseNumber,
        postalCode: home.postalCode,
        city: home.city,
        municipality: home.municipality,
      });
      if (!res.ok || !res.data) {
        const msg = res.message ?? 'Kunne ikke hente ejendomsdata.';
        setBbrErrors((e) => ({ ...e, [dreamHomeId]: msg }));
        await patchAddress(dreamHomeId, {
          bbrLastLookupAt: now,
          bbrLastErrorAt: now,
          bbrLastErrorMessage: msg,
        });
        return { ok: false, status: 'error', message: msg };
      }
      const body = res.data;
      if (body.status === 'available' && body.data) {
        const stored: PropertyPublicData = { ...body.data, dreamHomeId };
        const next = await storage.upsertPropertyPublicData(stored);
        setPropertyData(next);
        // Ryd evt. tidligere fejl for dette hus.
        setBbrErrors((e) => {
          if (!e[dreamHomeId]) return e;
          const { [dreamHomeId]: _removed, ...rest } = e;
          return rest;
        });
        const husnummerId = (stored.debug as any)?.husnummerId as string | undefined;
        await patchAddress(dreamHomeId, {
          husnummerId: husnummerId ?? home.husnummerId,
          adgangsadresseId: husnummerId ?? home.adgangsadresseId,
          bbrLookupKey: husnummerId ? 'husnummerId' : 'address',
          bbrLastLookupAt: now,
          bbrLastSuccessfulLookupAt: now,
          bbrLastErrorAt: undefined,
          bbrLastErrorMessage: undefined,
        });
        return { ok: true, status: 'available', data: stored };
      }
      // not_configured / not_found / disabled / error -> venlig besked, behold gamle data.
      const msg = body.message ?? `BBR-status: ${body.status}`;
      setBbrErrors((e) => ({ ...e, [dreamHomeId]: msg }));
      await patchAddress(dreamHomeId, {
        bbrLastLookupAt: now,
        bbrLastErrorAt: now,
        bbrLastErrorMessage: msg,
      });
      return { ok: false, status: body.status, message: msg };
    },
    [patchAddress],
  );

  const updateAllBbr: AppContextValue['updateAllBbr'] = useCallback(
    async (opts) => {
      const force = opts?.force ?? false;
      const onProgress = opts?.onProgress;
      if (!getBackendEnabled()) {
        return {
          ok: false,
          updated: 0,
          skipped: 0,
          failed: 0,
          errors: ['Backend er ikke slået til. Aktivér backend i Indstillinger.'],
        };
      }
      const FRESH_MS = 24 * 60 * 60 * 1000; // 24 timer
      // Kun aktive drømmehuse. Sekventielt (ét ad gangen) – ingen parallelle kald.
      const active = addresses.filter((a) => a.active);
      let updated = 0;
      let skipped = 0;
      let failed = 0;
      let unreachable = 0;
      const errors: string[] = [];

      for (let i = 0; i < active.length; i++) {
        const home = active[i];
        onProgress?.(i + 1, active.length, dreamDisplayName(home));
        // Kan vi overhovedet slå op? (kræver vejnavn + husnummer)
        if (!home.street?.trim() || !home.houseNumber?.trim()) {
          skipped++;
          continue;
        }
        // Spring over hvis data er friskt (< 24t), medmindre "Tving opdatering".
        if (!force) {
          const existing = propertyData.find((p) => p.dreamHomeId === home.id);
          const age = existing?.fetchedAt ? Date.now() - Date.parse(existing.fetchedAt) : NaN;
          if (!Number.isNaN(age) && age >= 0 && age < FRESH_MS) {
            skipped++;
            continue;
          }
        }
        try {
          const res = await fetchAndSaveBbrForDreamHome(home.id);
          if (res.ok && res.data) updated++;
          else {
            failed++;
            const m = res.message ?? res.status;
            if (/3002|backendbbr/i.test(m)) unreachable++;
            errors.push(`${dreamDisplayName(home)}: ${m}`);
          }
        } catch {
          failed++;
          errors.push(`${dreamDisplayName(home)}: uventet fejl`);
        }
      }

      // Hvis alle fejl skyldes at backendbbr ikke kører -> tydelig top-besked.
      if (failed > 0 && updated === 0 && unreachable >= failed) {
        return {
          ok: true,
          updated,
          skipped,
          failed,
          errors: ['BBR-backend på port 3002 svarer ikke. Start backendbbr først.', ...errors],
        };
      }
      return { ok: true, updated, skipped, failed, errors };
    },
    [addresses, propertyData, fetchAndSaveBbrForDreamHome],
  );

  // STEP 16-opfølgning: auto-hent BBR efter gemt drømmehus. Henter IKKE huset (det
  // er allerede gemt) – og blokerer aldrig gemningen. Springer over hvis: setting
  // er slået fra, backend ikke aktiv, data er friskt (<24t), eller et auto-opslag
  // allerede kører for samme drømmehus (dobbeltkald-guard).
  const autoBbrInFlight = useRef<Set<string>>(new Set());
  const autoFetchBbrForDreamHome: AppContextValue['autoFetchBbrForDreamHome'] = useCallback(
    async (dreamHomeId) => {
      if (settings.autoFetchBbr === false) {
        return { attempted: false, ok: false, status: 'skipped', message: 'Auto-hent er slået fra.' };
      }
      if (!getBackendEnabled()) {
        return {
          attempted: false,
          ok: false,
          status: 'no_backend',
          message: 'Backend er ikke aktiv — ejendomsdata kan hentes senere.',
        };
      }
      const existing = propertyData.find((p) => p.dreamHomeId === dreamHomeId);
      if (existing?.fetchedAt) {
        const age = Date.now() - Date.parse(existing.fetchedAt);
        if (!Number.isNaN(age) && age >= 0 && age < 24 * 60 * 60 * 1000) {
          return { attempted: false, ok: true, status: 'fresh', message: 'Ejendomsdata er allerede friske.' };
        }
      }
      if (autoBbrInFlight.current.has(dreamHomeId)) {
        return { attempted: false, ok: false, status: 'inflight' };
      }
      autoBbrInFlight.current.add(dreamHomeId);
      try {
        const res = await fetchAndSaveBbrForDreamHome(dreamHomeId);
        return {
          attempted: true,
          ok: res.ok,
          status: res.ok ? 'done' : res.status,
          message: res.message,
        };
      } finally {
        autoBbrInFlight.current.delete(dreamHomeId);
      }
    },
    [settings.autoFetchBbr, propertyData, fetchAndSaveBbrForDreamHome],
  );

  // STEP 15: manuel override af primær bygning (kun visning). Bruger updateAddress
  // (bumper updatedAt), så valget bevares i merge medmindre backup er nyere.
  const setPrimaryBuildingOverride: AppContextValue['setPrimaryBuildingOverride'] = useCallback(
    async (dreamHomeId, buildingId) => {
      await updateAddress(dreamHomeId, { primaryBuildingOverrideId: buildingId ?? undefined });
    },
    [updateAddress],
  );

  // --- Scan + nulstil --------------------------------------------------------

  const runTestScan: AppContextValue['runTestScan'] = useCallback(async () => {
    // Ingen aktive kilder -> venlig besked, intet scan.
    if (!hasEnabledSources()) {
      Alert.alert(
        'Ingen aktive datakilder',
        'Slå mindst én datakilde til under Indstillinger for at køre et scan.',
      );
      return {
        scannedAt: new Date().toISOString(),
        sourcesScanned: [],
        sourceIds: [],
        totalListingsFetched: 0,
        newMatchesCount: 0,
        updatedMatchesCount: 0,
        deactivatedMatchesCount: 0,
        errors: ['Ingen aktive datakilder'],
      };
    }

    setScanning(true);
    try {
      const now = new Date().toISOString();
      // STEP 5: vælg testdata ud fra det valgte scan-scenarie.
      setBoligsidenScenario(settings.scanScenario ?? 'normal');

      const { listings, sourcesScanned, sourceIds, errors } =
        await fetchAllListingsFromEnabledSources();
      // Send scannede kilde-id'er med, så kun de kilder kan deaktivere matches.
      const result = runScan(listings, addresses, searches, matches, sourceIds);

      setMatches(result.matches);
      await storage.saveMatches(result.matches);

      // Hvis en kilde fejlede OG vi ikke fik nogen boliger, undgår vi at
      // nedgradere drømmehus-status fejlagtigt (vi "kiggede" jo ikke rigtigt).
      const sourceFailedNoData = listings.length === 0 && errors.length > 0;

      let nextAddresses = addresses;
      const statusItems: DreamHomeStatusHistoryItem[] = [];

      if (!sourceFailedNoData) {
        // Opdater drømmehus-status (Til salg / Muligvis / Ikke til salg / Inaktiv).
        const updates = evaluateDreamHomes(addresses, listings, now);
        const updateById = new Map(updates.map((u) => [u.id, u]));
        nextAddresses = addresses.map((a) => {
          const u = updateById.get(a.id);
          if (!u) return a;
          const oldStatus = dreamStatus(a);
          if (u.currentStatus !== oldStatus) {
            statusItems.push({
              id: generateId('status'),
              dreamHomeId: a.id,
              createdAt: now,
              oldStatus,
              newStatus: u.currentStatus,
              reason: `Skiftede til "${DREAM_STATUS_LABELS[u.currentStatus]}" ved seneste scan`,
            });
          }
          return {
            ...a,
            lastCheckedAt: u.lastCheckedAt,
            currentStatus: u.currentStatus,
            lastMatchedAt: u.lastMatchedAt ?? a.lastMatchedAt,
          };
        });
        setAddresses(nextAddresses);
        await storage.saveAddresses(nextAddresses);
      }

      // Gem statushistorik.
      if (statusItems.length > 0) {
        const nextStatusHistory = await storage.addStatusHistoryItems(statusItems);
        setStatusHistory(nextStatusHistory);
      }

      const scanResult: ScanResult = {
        scannedAt: now,
        sourcesScanned,
        sourceIds,
        totalListingsFetched: listings.length,
        newMatchesCount: result.newMatches.length,
        updatedMatchesCount: result.updatedCount,
        deactivatedMatchesCount: result.deactivatedCount,
        errors,
      };
      setLastScan(scanResult);
      await storage.saveLastScan(scanResult);

      // Gem i scan-historik (nyeste først, max 10).
      const historyItem: ScanHistoryItem = {
        id: generateId('scan'),
        scannedAt: scanResult.scannedAt,
        sourceIds,
        sourceNames: sourcesScanned,
        totalListingsFetched: listings.length,
        newMatchesCount: result.newMatches.length,
        updatedMatchesCount: result.updatedCount,
        deactivatedMatchesCount: result.deactivatedCount,
        errors,
      };
      const nextHistory = [historyItem, ...scanHistory].slice(0, storage.SCAN_HISTORY_LIMIT);
      setScanHistory(nextHistory);
      await storage.saveScanHistory(nextHistory);

      // Gem prishistorik (STEP 5).
      if (result.priceChanges.length > 0) {
        const priceItems: PriceHistoryItem[] = result.priceChanges.map((pc) => ({
          id: generateId('price'),
          listingId: pc.listingId,
          source: pc.sourceId,
          oldPrice: pc.oldPrice,
          newPrice: pc.newPrice,
          changedAt: now,
        }));
        await storage.addPriceHistoryItems(priceItems);
      }

      // --- Notifikationer + log ---------------------------------------------
      const logItems: NotificationLogItem[] = [];
      const newDreamMatches = result.newMatches.filter((m) => m.isDreamHome);
      const hasNew = result.newMatches.length > 0;

      if (newDreamMatches.length > 0) {
        // Drømmehuse har FØRSTEPRIORITET (appens kernefunktion).
        const seen = new Set<string>();
        const alerts: DreamHomeAlert[] = [];
        for (const m of newDreamMatches) {
          const home = nextAddresses.find((a) => a.id === m.dreamHomeId);
          if (!home || (m.dreamHomeId && seen.has(m.dreamHomeId))) continue;
          if (m.dreamHomeId) seen.add(m.dreamHomeId);
          alerts.push({
            label: dreamDisplayName(home),
            address: dreamAddressLine(home),
            channels: dreamChannels(home),
            email: home.notificationEmail,
            phone: home.notificationPhone,
            dreamHomeId: home.id,
            listingId: m.listingId,
            matchId: m.id,
          });
        }
        if (settings.notifications.push && alerts.some((a) => a.channels?.app)) {
          await requestNotificationPermissions();
        }
        const dreamLogItems = await notifyDreamHomeForSale(alerts);
        logItems.push(...dreamLogItems);
      } else if (settings.notifications.push && hasNew) {
        const granted = await requestNotificationPermissions();
        if (granted) {
          await notifyNewMatches(result.newMatches);
        } else {
          fallbackToAlertIfNotificationsUnavailable(result.newMatches);
        }
      } else {
        notifyScanCompleted(scanResult);
      }

      // Log prisændringer som system-notifikationer.
      for (const pc of result.priceChanges) {
        const m = result.matches.find((x) => x.id === pc.matchId);
        logItems.push(
          buildPriceChangeLogItem({
            oldPrice: pc.oldPrice,
            newPrice: pc.newPrice,
            matchId: pc.matchId,
            listingId: pc.listingId,
            source: m?.sourceName,
            label: m?.title,
          }),
        );
      }

      // Log kildefejl venligt (uden crash).
      if (errors.length > 0) {
        logItems.push(buildSystemLogItem('Kildefejl ved scan', errors.join('; ')));
      }

      // Registrér altid selve scannet i historikken (markeret som læst).
      logItems.push(buildScanCompletedLogItem(scanResult));

      const nextLog = await storage.addNotificationLogItems(logItems);
      setNotificationLog(nextLog);

      return scanResult;
    } finally {
      setScanning(false);
    }
  }, [addresses, searches, matches, settings, scanHistory]);

  // --- Notifikationshistorik (STEP 5) ----------------------------------------

  const markNotificationRead: AppContextValue['markNotificationRead'] = useCallback(
    async (id) => {
      const next = await storage.markNotificationAsRead(id);
      setNotificationLog(next);
    },
    [],
  );

  const markAllNotificationsRead: AppContextValue['markAllNotificationsRead'] = useCallback(
    async () => {
      const next = await storage.markAllNotificationsAsRead();
      setNotificationLog(next);
    },
    [],
  );

  const clearNotifications: AppContextValue['clearNotifications'] = useCallback(async () => {
    await storage.clearNotificationLog();
    setNotificationLog([]);
  }, []);

  // --- Manuel registrering (STEP 6) ------------------------------------------

  const registerManualMatch: AppContextValue['registerManualMatch'] = useCallback(
    async (input) => {
      const now = new Date().toISOString();
      const home = input.dreamHomeId
        ? addresses.find((a) => a.id === input.dreamHomeId)
        : undefined;
      const listingId = generateId('manual');
      const address = home ? dreamAddressLine(home) : (input.address ?? '').trim();
      const title =
        input.title?.trim() ||
        (home ? dreamDisplayName(home) : address) ||
        'Manuel registrering';
      const refId = input.dreamHomeId ?? listingId;

      const match: PropertyMatch = {
        id: generateId('match'),
        listingId,
        title,
        address,
        price: input.price ?? 0,
        livingArea: input.livingArea ?? 0,
        landArea: input.landArea,
        propertyType: input.propertyType ?? 'andet',
        sourceId: 'manual',
        sourceName: input.sourceName?.trim() || 'Manuel',
        url: (input.url ?? '').trim(),
        status: 'ny',
        foundAt: now,
        lastSeenAt: now,
        matchedType: 'address',
        matchedRefId: refId,
        matchedLabel: home ? `Drømmehus: ${dreamDisplayName(home)}` : 'Manuel registrering',
        matchScore: home ? 100 : 90,
        matchReason: 'Manuelt registreret som til salg',
        dedupeKey: `${listingId}|manual|${refId}`,
        estateAgent: input.estateAgent?.trim() || undefined,
        isManual: true,
        isDreamHome: !!home,
        dreamHomeId: home?.id,
        dreamHomeName: home ? dreamDisplayName(home) : undefined,
        note: input.note?.trim() || undefined,
      };

      const nextMatches = [match, ...matches];
      setMatches(nextMatches);
      await storage.saveMatches(nextMatches);

      let logItem: NotificationLogItem;
      if (home) {
        const oldStatus = dreamStatus(home);
        const updatedHome: FollowedAddress = {
          ...home,
          currentStatus: 'for_sale' as DreamStatus,
          lastMatchedAt: now,
          lastCheckedAt: now,
        };
        const nextAddresses = addresses.map((a) => (a.id === home.id ? updatedHome : a));
        setAddresses(nextAddresses);
        await storage.saveAddresses(nextAddresses);

        if (oldStatus !== 'for_sale') {
          const nextStatusHistory = await storage.addStatusHistoryItems([
            {
              id: generateId('status'),
              dreamHomeId: home.id,
              createdAt: now,
              oldStatus,
              newStatus: 'for_sale' as DreamStatus,
              reason: 'Manuelt registreret som til salg',
              relatedListingId: listingId,
            },
          ]);
          setStatusHistory(nextStatusHistory);
        }

        if (settings.notifications.push && dreamChannels(home).app) {
          await requestNotificationPermissions();
        }
        logItem = await notifyDreamHomeRegistered({
          label: dreamDisplayName(home),
          address: dreamAddressLine(home),
          channels: dreamChannels(home),
          email: home.notificationEmail,
          phone: home.notificationPhone,
          dreamHomeId: home.id,
          listingId,
          matchId: match.id,
        });
      } else {
        Alert.alert('Annonce registreret', `${title} er gemt som manuel registrering.`);
        logItem = buildManualMatchLogItem({
          title: 'Annonce registreret',
          message: `${title}${address ? ` (${address})` : ''} er gemt manuelt.`,
          matchId: match.id,
          listingId,
          source: match.sourceName,
        });
      }

      const nextLog = await storage.addNotificationLogItems([logItem]);
      setNotificationLog(nextLog);
    },
    [addresses, matches, settings],
  );

  // --- Backup/eksport/import (STEP 6) ----------------------------------------

  const exportBackupJson: AppContextValue['exportBackupJson'] = useCallback(
    () => createBackupJson(),
    [],
  );

  const importBackupJson: AppContextValue['importBackupJson'] = useCallback(
    async (json, mode = 'replace') => {
      const res = validateBackupData(json);
      if (!res.ok || !res.file) {
        return { ok: false, error: res.error };
      }
      if (mode === 'merge') {
        await importBackupMerged(res.file);
      } else {
        await importBackupData(res.file);
      }
      await initSourceSettings();
      // Genindlæs fra storage, så state altid matcher det gemte resultat.
      const d = await dataRepository.loadAll();
      setAddresses(d.addresses);
      setSearches(d.searches);
      setMatches(d.matches);
      setNotificationLog(d.notificationLog);
      setStatusHistory(d.statusHistory);
      setScanHistory(d.scanHistory);
      setSettings(d.settings);
      setPropertyData(d.propertyPublicData ?? []);
      setBbrErrors({});
      setSourceStates(getSourceStates());
      return { ok: true };
    },
    [],
  );

  const resetAllData: AppContextValue['resetAllData'] = useCallback(async () => {
    await storage.clearAllData();
    setAddresses([]);
    setSearches([]);
    setMatches([]);
    setSettings(storage.DEFAULT_SETTINGS);
    setLastScan(null);
    setScanHistory([]);
    setNotificationLog([]);
    setStatusHistory([]);
    setPropertyData([]);
    setBbrErrors({});
    await initSourceSettings();
    setSourceStates(getSourceStates());
  }, []);

  const unreadNotifications = useMemo(
    () => notificationLog.filter((n) => !n.read).length,
    [notificationLog],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      addresses,
      searches,
      matches,
      settings,
      lastScan,
      scanHistory,
      notificationLog,
      statusHistory,
      unreadNotifications,
      sourceStates,
      loading,
      scanning,
      addAddress,
      updateAddress,
      deleteAddress,
      toggleAddressActive,
      addSearch,
      updateSearch,
      deleteSearch,
      toggleSearchActive,
      updateSettings,
      setSourceEnabled,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      registerManualMatch,
      exportBackupJson,
      importBackupJson,
      propertyData,
      bbrErrors,
      getPropertyPublicDataForDreamHome,
      fetchAndSaveBbrForDreamHome,
      updateAllBbr,
      setPrimaryBuildingOverride,
      autoFetchBbrForDreamHome,
      runTestScan,
      resetAllData,
    }),
    [
      addresses,
      searches,
      matches,
      settings,
      lastScan,
      scanHistory,
      notificationLog,
      statusHistory,
      unreadNotifications,
      sourceStates,
      loading,
      scanning,
      addAddress,
      updateAddress,
      deleteAddress,
      toggleAddressActive,
      addSearch,
      updateSearch,
      deleteSearch,
      toggleSearchActive,
      updateSettings,
      setSourceEnabled,
      markNotificationRead,
      markAllNotificationsRead,
      clearNotifications,
      registerManualMatch,
      exportBackupJson,
      importBackupJson,
      propertyData,
      bbrErrors,
      getPropertyPublicDataForDreamHome,
      fetchAndSaveBbrForDreamHome,
      updateAllBbr,
      setPrimaryBuildingOverride,
      autoFetchBbrForDreamHome,
      runTestScan,
      resetAllData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

/** Hook til at bruge app-state i en skærm. */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp skal bruges inde i en <AppProvider>.');
  }
  return ctx;
}
