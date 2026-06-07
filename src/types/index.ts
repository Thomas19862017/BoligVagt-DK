// Centrale TypeScript-typer for BoligVagt DK.
// Disse typer deles af hele appen (skærme, services og datakilder),
// så vi har ét sted at vedligeholde datamodellen.
//
// STEP 2: Flere felter er tilføjet som OPTIONAL, så gamle lokalt gemte data
// fra STEP 1 stadig kan indlæses uden at appen crasher.

/** Boligtyper som brugeren kan søge efter. */
export type PropertyType =
  | 'villa'
  | 'raekkehus'
  | 'ejerlejlighed'
  | 'landejendom'
  | 'fritidshus'
  | 'grund'
  | 'andet';

/** Pæne danske labels til visning af boligtyper i UI'et. */
export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  villa: 'Villa',
  raekkehus: 'Rækkehus',
  ejerlejlighed: 'Ejerlejlighed',
  landejendom: 'Landejendom',
  fritidshus: 'Fritidshus',
  grund: 'Grund',
  andet: 'Andet',
};

/** Alle boligtyper i fast rækkefølge (bruges til lister/valg i UI). */
export const ALL_PROPERTY_TYPES: PropertyType[] = [
  'villa',
  'raekkehus',
  'ejerlejlighed',
  'landejendom',
  'fritidshus',
  'grund',
  'andet',
];

/** Status på en bolig-annonce / et match. */
export type ListingStatus = 'ny' | 'aktiv' | 'ikke_til_salg';

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  ny: 'Ny',
  aktiv: 'Aktiv',
  ikke_til_salg: 'Ikke længere til salg',
};

// =============================================================================
// Adresseopslag (DAWA / adressekilde) – se src/services/addressLookupService.ts
// =============================================================================

/** Kilde til et adresseforslag. */
export type AddressSuggestionSource = 'autocomplete' | 'datavask' | 'fallback' | 'reverse';

/** Et autocomplete-forslag fra adresseopslag (fx DAWA). */
export interface AddressSuggestion {
  id: string; // Kildens id (fx DAWA adresse-id)
  label: string; // Visningstekst, fx "Søndergade 12, 8960 Randers SØ"
  street: string; // Vejnavn
  houseNumber: string; // Husnummer (kan være "12B")
  postalCode: string; // Postnummer
  city: string; // By (officiel postby)
  municipality?: string; // Kommune hvis tilgængelig
  supplementaryCity?: string; // Supplerende bynavn/lokalområde (fx "Sall")
  latitude?: number;
  longitude?: number;
  confidence?: AddressConfidence; // STEP 10B
  source?: AddressSuggestionSource; // STEP 10B
  raw?: unknown; // Original data fra kilden (til debugging/fremtid)
}

/** En normaliseret adresse, klar til lagring og sammenligning. */
export interface NormalizedAddress {
  id?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  normalizedKey: string; // Stabil nøgle til match (vejnavn|husnr|postnr)
  latitude?: number;
  longitude?: number;
}

/** Hvor en adresse stammer fra. */
export type AddressOrigin = 'manual' | 'address_lookup' | 'location_reverse';

/** Prioritet på et drømmehus. */
export type DreamPriority = 'low' | 'normal' | 'high';

export const DREAM_PRIORITY_LABELS: Record<DreamPriority, string> = {
  low: 'Lav',
  normal: 'Normal',
  high: 'Høj',
};

/** Aktuel status på et drømmehus (opdateres ved scan). */
export type DreamStatus =
  | 'not_for_sale'
  | 'possibly_for_sale'
  | 'for_sale'
  | 'inactive';

export const DREAM_STATUS_LABELS: Record<DreamStatus, string> = {
  not_for_sale: 'Ikke til salg',
  possibly_for_sale: 'Muligvis til salg',
  for_sale: 'Til salg',
  inactive: 'Inaktiv',
};

/** Hvilke notifikationskanaler brugeren ønsker for et drømmehus. */
export interface DreamNotificationChannels {
  app: boolean; // Lokal/app-notifikation
  email: boolean; // Mail (placeholder i prototypen)
  sms: boolean; // SMS (placeholder i prototypen)
}

/**
 * En adresse som brugeren følger = et "drømmehus".
 * Typen hedder stadig FollowedAddress internt (for at undgå stor refaktorering),
 * men i UI'et omtales den som et "Drømmehus". Se også alias DreamHome nedenfor.
 */
export interface FollowedAddress {
  id: string;
  street: string; // Vejnavn (streetName)
  houseNumber: string; // Husnummer (string, da der kan være fx "12B")
  postalCode: string; // Postnummer
  city: string; // By
  note?: string; // Valgfri note
  active: boolean; // Aktiv/inaktiv
  createdAt: string; // ISO-dato

  // --- STEP 2 (alle optional for bagudkompatibilitet) ---
  updatedAt?: string;
  addressId?: string; // Generisk id fra adressekilde
  dawaId?: string; // DAWA-specifikt id (hvis valgt via DAWA)
  normalizedKey?: string; // Stabil match-nøgle
  latitude?: number;
  longitude?: number;
  origin?: AddressOrigin; // "manual" | "address_lookup"

  // --- STEP 4: Drømmehus-felter (alle optional for bagudkompatibilitet) ---
  displayName?: string; // Kælenavn, fx "Det røde hus ved skolen"
  addressLine?: string; // Hele adressen som tekst (valgfri)
  municipality?: string; // Kommune
  priority?: DreamPriority; // "low" | "normal" | "high"
  dreamReason?: string; // Hvorfor er dette et drømmehus?
  notificationChannels?: DreamNotificationChannels;
  notificationEmail?: string; // Placeholder – ingen rigtig mail i prototypen
  notificationPhone?: string; // Placeholder – ingen rigtig SMS i prototypen
  lastCheckedAt?: string; // Hvornår tjekkede vi sidst (ved scan)
  lastMatchedAt?: string; // Hvornår matchede den sidst
  currentStatus?: DreamStatus; // Aktuel status

  // --- STEP 10: Adressevalidering (alle optional for bagudkompatibilitet) ---
  officialAddressId?: string; // Officielt adresse-id (fx DAWA)
  addressVerified?: boolean; // Er adressen verificeret mod officielle data?
  addressVerifiedAt?: string; // Hvornår blev den verificeret (ISO)
  addressValidationConfidence?: AddressConfidence;
  addressValidationMessage?: string;
  addressRaw?: unknown; // Rå svar fra adressetjenesten (til fremtid/debug)

  // --- STEP 13: cache af officielle adresse-/BBR-nøgler (alle optional) ---
  dawaAddressId?: string; // DAWA adresse-id (hvis kendt)
  adgangsadresseId?: string; // DAWA adgangsadresse-id (= husnummer-id)
  husnummerId?: string; // BBR husnummer-id brugt til BBR-opslag
  bbrLookupKey?: string; // hvilken nøgle blev brugt: "husnummerId" | "address"
  bbrLastLookupAt?: string; // seneste BBR-forsøg (ISO)
  bbrLastSuccessfulLookupAt?: string; // seneste SUCCESFULDE BBR-opslag (ISO)
  bbrLastErrorAt?: string; // seneste BBR-fejl (ISO)
  bbrLastErrorMessage?: string; // seneste BBR-fejlbesked

  // --- STEP 15: manuel override af primær bygning (kun visning) ---
  primaryBuildingOverrideId?: string;
}

/** Hvor sikker en adressevalidering er. */
export type AddressConfidence = 'high' | 'medium' | 'low' | 'none';

/** Læsbart alias: et drømmehus er teknisk set en FollowedAddress. */
export type DreamHome = FollowedAddress;

// =============================================================================
// STEP 11: BBR / offentlige ejendomsdata (IKKE salgsstatus)
// =============================================================================

export type BbrDataStatus = 'available' | 'not_configured' | 'not_found' | 'error';
export type BbrProvider = 'mock' | 'datafordeler';

/** En bygning fra BBR. Alle felter optional – BBR-data kan variere. */
export interface BbrBuilding {
  buildingId?: string;
  buildingNumber?: string;
  usage?: string; // BBR-anvendelseskode
  usageText?: string; // Læsbar anvendelse
  buildYear?: number;
  renovationYear?: number;
  livingArea?: number; // Boligareal (m2)
  buildingArea?: number; // Bebygget areal (m2)
  totalArea?: number; // Samlet bygningsareal (m2)
  floors?: number;
  roofMaterial?: string;
  outerWallMaterial?: string;
  heating?: string; // Varmeinstallation/opvarmning
  category?: 'primary' | 'secondary'; // primær bolig vs. øvrig bygning
}

/** En bolig-/erhvervsenhed fra BBR. */
export interface BbrUnit {
  unitId?: string;
  usage?: string;
  usageText?: string;
  livingArea?: number;
  rooms?: number;
  toilet?: string;
  bathroom?: string;
  toiletCount?: number; // antal vandskyllende toiletter
  bathroomCount?: number; // antal badeværelser
}

/** En matrikel/grund (optional). */
export interface BbrLandParcel {
  parcelId?: string;
  area?: number;
  zoning?: string;
}

/** Offentlige ejendomsdata (BBR) for ét drømmehus/adresse. Gemmes lokalt. */
export interface PropertyPublicData {
  id: string;
  dreamHomeId?: string;
  officialAddressId?: string;
  fetchedAt: string; // ISO
  provider: BbrProvider;
  status: BbrDataStatus;
  addressLabel: string;
  municipality?: string;
  buildings: BbrBuilding[];
  units: BbrUnit[];
  landParcels?: BbrLandParcel[];
  raw?: unknown;
  sourceAttribution: string;
  source?: 'datafordeler_bbr' | 'mock'; // tydelig kilde (live vs mock)
  badge?: string; // fx "BBR-data fra Datafordeler" / "Prototype/mockdata"
  secondaryBuildingCount?: number; // antal øvrige bygninger (garage/udhus mv.)
  confidence?: AddressConfidence; // STEP 15: sikkerhed på BBR-match
  warnings?: string[]; // STEP 15: advarsler
  lookupTrace?: BbrLookupTrace; // STEP 15: diagnose
  debug?: Record<string, unknown>; // hvilken backend/husnummerId/areal mv.
}

/** STEP 15: Diagnose/trace af et BBR-opslag (adresse -> BBR). */
export interface BbrLookupTrace {
  inputAddress?: string;
  usedOfficialAddressId?: string;
  usedDawaAddressId?: string;
  usedHusnummerId?: string;
  usedAdgangsadresseId?: string;
  usedBbrLookupKey?: string;
  resolvedAddressLabel?: string;
  resolvedStreetName?: string;
  resolvedHouseNumber?: string;
  resolvedPostalCode?: string;
  resolvedCity?: string;
  resolvedSupplementaryCity?: string;
  resolvedMunicipality?: string;
  resolvedLatitude?: number;
  resolvedLongitude?: number;
  grundarealSource?: string;
  buildingsReturnedCount: number;
  residentialBuildingsCount: number;
  secondaryBuildingsCount: number;
  unitsReturnedCount: number;
  primaryBuildingId?: string;
  primarySelectionReason: string;
  confidence: AddressConfidence;
  warnings: string[];
  rawIds?: { bygninger: string[]; enheder: string[] };
}

/** Læsbart alias. */
export type BbrPropertyData = PropertyPublicData;

/** Svar fra et BBR-opslag via backend. */
export interface BbrLookupResponse {
  status: BbrDataStatus | 'disabled';
  message?: string;
  data?: PropertyPublicData;
}

/** En gemt boligsøgning ud fra parametre. */
export interface SavedSearch {
  id: string;
  name: string; // Navn på søgning
  area: string; // Område/by
  postalCode: string; // Postnummer (valgfrit i praksis)
  minPrice?: number;
  maxPrice?: number;
  minSize?: number; // Min m2
  maxSize?: number; // Max m2
  propertyTypes: PropertyType[]; // Tom liste = alle typer
  buildYearFrom?: number; // Byggeår fra
  buildYearTo?: number; // Byggeår til
  active: boolean;
  createdAt: string;
  updatedAt?: string; // STEP 2
}

/**
 * En bolig-annonce hentet fra en datakilde (i prototypen fra mock-data).
 * Dette er "rå" data fra en kilde, før vi laver et match ud af den.
 *
 * Felterne street/landArea/sourceId/sourceName bevares fra STEP 1 (så alt
 * eksisterende stadig virker). STEP 2 tilføjer firstSeenAt/lastSeenAt.
 */
export interface PropertyListing {
  id: string;
  title: string;
  street: string; // Vejnavn (streetName)
  houseNumber: string;
  postalCode: string;
  city: string;
  price: number;
  livingArea: number; // Boligareal i m2
  landArea?: number; // Grundareal/plotArea i m2 (hvis kendt)
  propertyType: PropertyType;
  buildYear?: number;
  sourceId: string; // Hvilken datakilde (fx "boligsiden", "mock")
  sourceName: string; // Pænt navn på kilden (fx "Boligsiden")
  url: string;
  status: ListingStatus;

  // --- STEP 2 (optional) ---
  firstSeenAt?: string;
  lastSeenAt?: string;

  // --- STEP 3 (optional) ---
  municipality?: string; // Kommune, fx "Randers"
  estateAgent?: string; // Mægler, fx "home", "EDC", "danbolig", "Nybolig"
  imageUrl?: string; // Billede-placeholder
  daysOnMarket?: number; // Antal dage til salg (hvis kendt)
}

/** Hvad et match blev fundet på baggrund af. */
export type MatchedType = 'address' | 'search';

/**
 * Et match mellem en bolig-annonce og enten en fulgt adresse eller en søgning.
 * Vi gemmer et "snapshot" af boligens data, så matchet kan vises selvom
 * den oprindelige annonce senere ændrer sig.
 */
export interface PropertyMatch {
  id: string;
  listingId: string; // Reference til den oprindelige annonce
  title: string;
  address: string; // Fuld adresse som tekst
  price: number;
  livingArea: number;
  landArea?: number;
  propertyType: PropertyType;
  buildYear?: number;
  sourceId?: string; // STEP 2: hvilken kilde matchet kom fra
  sourceName: string;
  url: string;
  status: ListingStatus;
  foundAt: string; // Fundet-dato (ISO)
  lastSeenAt: string; // Sidst set-dato (ISO)
  matchedType: MatchedType; // Matchede på adresse eller søgning
  matchedRefId: string; // Id på den adresse/søgning der matchede
  matchedLabel: string; // Tekst der beskriver hvad den matchede på

  // --- STEP 2 (optional for bagudkompatibilitet med STEP 1-data) ---
  matchScore?: number; // 0-100, hvor sikkert matchet er
  matchReason?: string; // Kort begrundelse, fx "Præcis adresse"
  dedupeKey?: string; // Stabil nøgle til at undgå dubletter

  // --- STEP 3 (optional) ---
  estateAgent?: string; // Mægler, fx "home Aarhus Nord"

  // --- STEP 4 (optional): drømmehus-match ---
  isDreamHome?: boolean; // True hvis matchet er et konkret drømmehus/adresse
  dreamHomeId?: string; // Reference til drømmehusets id
  dreamHomeName?: string; // Visningsnavn/adresse på drømmehuset

  // --- STEP 5 (optional): prisændring ---
  previousPrice?: number; // Forrige pris, hvis prisen er ændret
  priceChangedAt?: string; // Hvornår prisen sidst blev ændret (ISO)

  // --- STEP 6 (optional): manuel registrering ---
  isManual?: boolean; // True hvis brugeren selv har registreret matchet
  note?: string; // Brugerens note til en manuel registrering
}

/**
 * Input til en MANUEL registrering af en bolig fundet til salg (STEP 6).
 * Brugeren indtaster selv felterne – appen henter/parser IKKE noget automatisk.
 */
export interface ManualListingInput {
  dreamHomeId?: string; // Relateret drømmehus (valgfrit)
  url?: string;
  title?: string;
  address?: string;
  price?: number;
  livingArea?: number;
  landArea?: number;
  propertyType?: PropertyType;
  estateAgent?: string;
  sourceName?: string; // fx "Manuel / Boligsiden", "Boligsiden", "Mægler", "Andet"
  note?: string;
}

/** Brugerens notifikations-præferencer. */
export interface NotificationPreference {
  push: boolean; // Lokal/push-notifikationer til/fra
  mail: boolean; // Mail-notifikationer til/fra
  dailyDigest: boolean; // Daglig opsamling til/fra
}

// =============================================================================
// STEP 5: Notifikationshistorik, statushistorik, prishistorik, scan-scenarier
// =============================================================================

/** Hvilken slags notifikation en log-post er. */
export type NotificationType =
  | 'dream_home_for_sale'
  | 'search_match'
  | 'scan_completed'
  | 'system';

export const NOTIFICATION_TYPE_LABELS: Record<NotificationType, string> = {
  dream_home_for_sale: 'DRØMMEHUS',
  search_match: 'SØGNING',
  scan_completed: 'SCAN',
  system: 'SYSTEM',
};

/** Resultatet af at sende på en enkelt kanal. */
export type NotificationChannelResult = 'sent' | 'skipped' | 'failed' | 'placeholder';

export const CHANNEL_RESULT_LABELS: Record<NotificationChannelResult, string> = {
  sent: 'sendt',
  skipped: 'skipped',
  failed: 'failed',
  placeholder: 'placeholder',
};

/** En post i notifikationshistorikken. */
export interface NotificationLogItem {
  id: string;
  createdAt: string; // ISO
  type: NotificationType;
  title: string;
  message: string;
  channels: { app: boolean; email: boolean; sms: boolean };
  channelResults?: {
    app?: NotificationChannelResult;
    email?: NotificationChannelResult;
    sms?: NotificationChannelResult;
  };
  relatedDreamHomeId?: string;
  relatedMatchId?: string;
  relatedListingId?: string;
  source?: string;
  read: boolean;
  meta?: Record<string, unknown>;
}

/** En statusændring på et drømmehus (historik). */
export interface DreamHomeStatusHistoryItem {
  id: string;
  dreamHomeId: string;
  createdAt: string; // ISO
  oldStatus?: DreamStatus;
  newStatus: DreamStatus;
  reason: string;
  relatedListingId?: string;
  scanId?: string;
}

/** En prisændring på en bolig (historik). */
export interface PriceHistoryItem {
  id: string;
  listingId: string;
  source?: string;
  oldPrice: number;
  newPrice: number;
  changedAt: string; // ISO
}

/** Scan-scenarie til simulering/test. */
export type ScanScenario =
  | 'normal'
  | 'dream_home_for_sale'
  | 'dream_home_removed'
  | 'price_change'
  | 'no_matches'
  | 'source_error';

export const SCAN_SCENARIO_LABELS: Record<ScanScenario, string> = {
  normal: 'Normal mockdata',
  dream_home_for_sale: 'Drømmehus kommer til salg',
  dream_home_removed: 'Drømmehus fjernes igen',
  price_change: 'Prisændring',
  no_matches: 'Ingen matches',
  source_error: 'Kildefejl',
};

export const ALL_SCAN_SCENARIOS: ScanScenario[] = [
  'normal',
  'dream_home_for_sale',
  'dream_home_removed',
  'price_change',
  'no_matches',
  'source_error',
];

/** Måde en datakilde kører på. */
export type SourceMode = 'mock' | 'live' | 'disabled';

/** Lokalt gemt indstilling for en datakilde (til/fra + mode). */
export interface SourceSetting {
  sourceId: string;
  enabled: boolean;
  mode: SourceMode;
}

/** Appens indstillinger (gemmes lokalt). */
export interface AppSettings {
  notifications: NotificationPreference;
  openAiApiKey: string; // KUN til privat test – se src/config/openai.ts
  appVersion: string;
  scanScenario?: ScanScenario; // STEP 5: valgt test-scenarie (default "normal")

  // STEP 10B: backend-forbindelse (kan sættes i appen uden kodeændring).
  backendEnabled?: boolean;
  backendBaseUrl?: string; // fx http://192.168.0.33:3001 (PC'ens LAN-IP)

  // STEP 16-opfølgning: hent BBR automatisk når et drømmehus gemmes (default til).
  autoFetchBbr?: boolean;
}

/**
 * Interface som alle datakilder skal følge.
 * Den fulde definition ligger i src/sources/types.ts.
 */
export interface DataSource {
  id: string;
  name: string;
  enabled: boolean;
  mode?: SourceMode; // STEP 2
  fetchListings: () => Promise<PropertyListing[]>;
}

/** Resultatet af et scan (vises til brugeren og kan gemmes lokalt). */
export interface ScanResult {
  scannedAt: string; // ISO-dato
  sourcesScanned: string[]; // Navne på kilder der blev scannet
  sourceIds?: string[]; // STEP 3: id'er på kilder der blev scannet
  totalListingsFetched: number;
  newMatchesCount: number;
  updatedMatchesCount: number;
  deactivatedMatchesCount: number;
  errors: string[];
}

/**
 * Et gemt scan i historikken. Vi beholder de seneste fx 10, så brugeren kan
 * se "Seneste scanninger". Klar til en senere scan-historik-skærm.
 */
export interface ScanHistoryItem {
  id: string;
  scannedAt: string;
  sourceIds: string[];
  sourceNames: string[];
  totalListingsFetched: number;
  newMatchesCount: number;
  updatedMatchesCount: number;
  deactivatedMatchesCount: number;
  errors: string[];
}

// =============================================================================
// STEP 6: Backup/eksport-format
// =============================================================================

/** Alle lokale data der indgår i en backup. */
export interface BackupData {
  addresses: FollowedAddress[];
  searches: SavedSearch[];
  matches: PropertyMatch[];
  notificationLog: NotificationLogItem[];
  statusHistory: DreamHomeStatusHistoryItem[];
  priceHistory: PriceHistoryItem[];
  scanHistory: ScanHistoryItem[];
  settings: AppSettings;
  sourceSettings: SourceSetting[];
  propertyPublicData?: PropertyPublicData[]; // STEP 13: BBR-data pr. drømmehus
}

/** Backup-fil (det der eksporteres/importeres som JSON). */
export interface BackupFile {
  version: number;
  appName: string;
  exportedAt: string;
  data: BackupData;
}

/** Hvordan en import skal anvendes. */
export type ImportMode = 'replace' | 'merge';

// =============================================================================
// STEP 7: Backend-/auth-forberedelse (KUN typer/stubs – ingen rigtig backend)
// =============================================================================

/** Hvor data læses/skrives fra. I dag altid "local". */
export type RepositoryMode = 'local' | 'remote' | 'hybrid';

/** En indlogget bruger (forberedt – ingen rigtig login i STEP 7). */
export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
}

/** Appens auth-tilstand. I STEP 7 altid guest/local. */
export interface AuthState {
  isAuthenticated: boolean;
  user?: AuthUser;
  mode: 'guest' | 'authenticated';
}

/** Status for synkronisering med en (fremtidig) backend. */
export interface SyncStatus {
  mode: RepositoryMode;
  backendConfigured: boolean;
  lastSyncedAt?: string;
  message: string;
}
