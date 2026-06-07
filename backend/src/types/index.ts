// Backend-typer (STEP 8).
//
// Disse er KOPIERET tæt på appens src/types/index.ts, så datamodellen er ens.
// Senere kan typer flyttes til en delt "shared" package – det gør vi IKKE nu
// for at holde det simpelt og stabilt.

export type PropertyType =
  | 'villa'
  | 'raekkehus'
  | 'ejerlejlighed'
  | 'landejendom'
  | 'fritidshus'
  | 'grund'
  | 'andet';

export type ListingStatus = 'ny' | 'aktiv' | 'ikke_til_salg';
export type DreamPriority = 'low' | 'normal' | 'high';
export type DreamStatus = 'not_for_sale' | 'possibly_for_sale' | 'for_sale' | 'inactive';
export type SourceMode = 'mock' | 'live' | 'disabled';
export type MatchedType = 'address' | 'search';

export type NotificationType =
  | 'dream_home_for_sale'
  | 'search_match'
  | 'scan_completed'
  | 'system';

export interface DreamHome {
  id: string;
  userId: string;
  displayName?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  normalizedKey?: string;
  latitude?: number;
  longitude?: number;
  note?: string;
  dreamReason?: string;
  priority?: DreamPriority;
  active: boolean;
  currentStatus?: DreamStatus;
  lastCheckedAt?: string;
  lastMatchedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedSearch {
  id: string;
  userId: string;
  name: string;
  area: string;
  postalCode: string;
  minPrice?: number;
  maxPrice?: number;
  minSize?: number;
  maxSize?: number;
  propertyTypes: PropertyType[];
  buildYearFrom?: number;
  buildYearTo?: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PropertyListing {
  id: string;
  source: string; // sourceId, fx "boligsiden"
  externalId?: string;
  title: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  price: number;
  livingArea: number;
  landArea?: number;
  propertyType: PropertyType;
  buildYear?: number;
  estateAgent?: string;
  url: string;
  status: ListingStatus;
  firstSeenAt?: string;
  lastSeenAt?: string;
}

export interface PropertyMatch {
  id: string;
  userId: string;
  dreamHomeId?: string;
  savedSearchId?: string;
  listingId: string;
  title: string;
  address: string;
  price: number;
  livingArea: number;
  landArea?: number;
  propertyType: PropertyType;
  buildYear?: number;
  sourceId: string;
  sourceName: string;
  url: string;
  status: ListingStatus;
  matchType: MatchedType;
  matchReason: string;
  score: number;
  isDreamHome: boolean;
  isManual?: boolean;
  estateAgent?: string;
  note?: string;
  foundAt: string;
  lastSeenAt: string;
  dedupeKey: string;
}

export interface NotificationLogItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  channels: { app: boolean; email: boolean; sms: boolean };
  channelResults?: {
    app?: 'sent' | 'skipped' | 'failed' | 'placeholder';
    email?: 'sent' | 'skipped' | 'failed' | 'placeholder';
    sms?: 'sent' | 'skipped' | 'failed' | 'placeholder';
  };
  relatedDreamHomeId?: string;
  relatedMatchId?: string;
  relatedListingId?: string;
  source?: string;
  read: boolean;
  createdAt: string;
}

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

export interface ScanResult {
  scannedAt: string;
  sourcesScanned: string[];
  sourceIds: string[];
  totalListingsFetched: number;
  newMatchesCount: number;
  updatedMatchesCount: number;
  deactivatedMatchesCount: number;
  errors: string[];
}

/** Interface som alle backend-datakilder følger. */
export interface DataSource {
  id: string;
  name: string;
  enabled: boolean;
  mode: SourceMode;
  fetchListings: () => Promise<PropertyListing[]>;
}

// =============================================================================
// STEP 10: Live adresseopslag (officielle/offentlige danske adressedata)
// =============================================================================

export type AddressConfidence = 'high' | 'medium' | 'low' | 'none';
export type AddressSuggestionSource = 'autocomplete' | 'datavask' | 'fallback' | 'reverse';

/** Et adresseforslag fra officielt opslag (fx DAWA autocomplete/datavask). */
export interface OfficialAddressSuggestion {
  id: string;
  label: string;
  streetName: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  supplementaryCity?: string; // supplerende bynavn (fx "Sall")
  latitude?: number;
  longitude?: number;
  normalizedKey?: string;
  confidence?: AddressConfidence;
  source?: AddressSuggestionSource;
  raw?: unknown;
}

/** Detaljer for en valgt/verificeret adresse. */
export interface OfficialAddressDetails {
  id: string;
  label: string;
  streetName: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  latitude?: number;
  longitude?: number;
  normalizedKey: string;
  raw?: unknown;
}

/** Resultatet af en adressevalidering. */
export interface AddressValidationResult {
  valid: boolean;
  confidence: AddressConfidence;
  normalizedAddress?: OfficialAddressDetails;
  suggestions?: OfficialAddressSuggestion[]; // alternativer hvis usikkert
  message?: string;
  raw?: unknown;
}

// =============================================================================
// STEP 11: BBR / offentlige ejendomsdata (IKKE salgsstatus)
// =============================================================================

export type BbrDataStatus = 'available' | 'not_configured' | 'not_found' | 'error';
export type BbrProvider = 'mock' | 'datafordeler';

/** En bygning fra BBR. Alle felter optional – BBR-data kan variere. */
export interface BbrBuilding {
  buildingId?: string;
  buildingNumber?: string;
  usage?: string; // BBR-anvendelseskode (fx "120")
  usageText?: string; // Læsbar anvendelse (fx "Fritliggende enfamiliehus")
  buildYear?: number;
  renovationYear?: number;
  livingArea?: number; // Samlet boligareal (m2)
  buildingArea?: number; // Bebygget areal (m2)
  totalArea?: number; // Samlet bygningsareal (m2)
  floors?: number; // Antal etager
  roofMaterial?: string;
  outerWallMaterial?: string;
  heating?: string; // Varmeinstallation/opvarmning (byg056)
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
  toiletCount?: number; // antal vandskyllende toiletter (enh065)
  bathroomCount?: number; // antal badeværelser (enh066)
}

/** En matrikel/grund (optional). */
export interface BbrLandParcel {
  parcelId?: string;
  area?: number; // Grundareal (m2)
  zoning?: string; // Zonestatus (fx "Byzone", "Landzone")
}

/** Offentlige ejendomsdata (BBR) for én adresse. */
export interface BbrPropertyData {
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
  warnings?: string[]; // STEP 15: advarsler (fx flere boligbygninger)
  lookupTrace?: BbrLookupTrace; // STEP 15: diagnose af opslaget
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

/** Svar fra BBR-opslag. `disabled` hvis BBR er slået helt fra. */
export interface BbrLookupResponse {
  status: BbrDataStatus | 'disabled';
  message?: string;
  data?: BbrPropertyData;
}
