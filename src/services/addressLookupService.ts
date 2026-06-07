// =============================================================================
// Adresseopslag (dansk adresseautocomplete) – app-side (STEP 2 + STEP 10B-fix)
// =============================================================================
//
// Bruger offentlige danske adressedata (DAWA) via fetch. DAWA hostes nu på
// Dataforsyningen (api.dataforsyningen.dk) – den gamle host api.dawa.dk svarer
// 404. Vi prøver flere base-URL'er for robusthed, sætter timeout og headers.
//
// VIGTIGT om "Network request failed" på telefonen:
//   Et direkte opslag fra TELEFONEN kræver, at telefonen selv har internet og
//   kan nå DAWA. Hvis telefonen er på et netværk uden rigtigt internet (fx kun
//   LAN til PC'en), eller Androids netværkslag afviser kaldet, fejler det med
//   "Network request failed". Den robuste løsning er at lade BACKENDEN (på
//   PC'en) lave opslaget – se backendApiClient + src/config/backend.ts.
//   Brugeren kan ALTID skrive adressen manuelt.

import { AddressConfidence, AddressSuggestion, NormalizedAddress } from '../types';
import {
  buildAddressKey,
  houseNumberDigits,
  looselyEquals,
  normalizePostalCode,
} from '../utils/text';

// Primær base + fallback (api.dawa.dk er deprecated -> 404).
const BASE_URLS = ['https://api.dataforsyningen.dk', 'https://api.dawa.dk'];
const TIMEOUT_MS = 8000;

/** Kastes når ALLE base-URL'er fejler (netværk/utilgængelig). */
export class AddressNetworkError extends Error {
  constructor(message = 'Adresseopslag kunne ikke nås.') {
    super(message);
    this.name = 'AddressNetworkError';
  }
}

/**
 * Hent JSON fra et DAWA-relativt path; prøv base-URL'erne i rækkefølge.
 * Kaster AddressNetworkError hvis ingen base svarede 2xx.
 */
async function dawaGet(pathAndQuery: string): Promise<unknown> {
  let triedNetwork = false;
  for (const base of BASE_URLS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      triedNetwork = true;
      const res = await fetch(`${base}${pathAndQuery}`, {
        headers: {
          Accept: 'application/json',
          // Nogle WAF'er afviser kald uden en "normal" User-Agent.
          'User-Agent': 'BoligVagtDK/1.0 (Expo; adresseopslag)',
        },
        signal: controller.signal,
      });
      if (res.ok) return await res.json();
      console.warn(`Adresseopslag ${base} svarede ${res.status}`);
    } catch (error) {
      console.warn(`Adresseopslag via ${base} fejlede:`, error);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AddressNetworkError(
    triedNetwork
      ? 'Adresseopslag kunne ikke nås (tjek internet på telefonen, eller brug backend).'
      : 'Adresseopslag er ikke tilgængeligt.',
  );
}

// --- DAWA-rå former ---------------------------------------------------------

interface DawaAddress {
  id?: string;
  vejnavn?: string;
  husnr?: string;
  postnr?: string;
  postnrnavn?: string;
  supplerendebynavn?: string | null;
  kommunekode?: string;
  x?: number;
  y?: number;
  betegnelse?: string;
}

interface DawaAutocompleteItem {
  tekst: string;
  adresse?: DawaAddress;
}

interface DawaVaskResponse {
  kategori?: 'A' | 'B' | 'C';
  resultater?: { adresse?: DawaAddress; aktueladresse?: DawaAddress }[];
}

function label(a: DawaAddress): string {
  if (a.betegnelse) return a.betegnelse;
  const supp = a.supplerendebynavn ? `, ${a.supplerendebynavn}` : '';
  return `${a.vejnavn ?? ''} ${a.husnr ?? ''}${supp}, ${a.postnr ?? ''} ${a.postnrnavn ?? ''}`.trim();
}

function toSuggestion(
  a: DawaAddress,
  confidence: AddressConfidence,
  source: 'autocomplete' | 'datavask',
): AddressSuggestion {
  return {
    id: a.id ?? label(a),
    label: label(a),
    street: a.vejnavn ?? '',
    houseNumber: a.husnr ?? '',
    postalCode: a.postnr ?? '',
    city: a.postnrnavn ?? '',
    municipality: a.kommunekode,
    supplementaryCity: a.supplerendebynavn ?? undefined,
    latitude: typeof a.y === 'number' ? a.y : undefined,
    longitude: typeof a.x === 'number' ? a.x : undefined,
    confidence,
    source,
    raw: a,
  };
}

function kategoriToConfidence(kat?: string): AddressConfidence {
  if (kat === 'A') return 'high';
  if (kat === 'B') return 'medium';
  if (kat === 'C') return 'low';
  return 'none';
}

// --- Autocomplete + datavask ------------------------------------------------

async function autocomplete(query: string): Promise<DawaAddress[]> {
  const data = await dawaGet(
    `/adresser/autocomplete?q=${encodeURIComponent(query)}&per_side=10&srid=4326`,
  );
  if (!Array.isArray(data)) return [];
  return (data as DawaAutocompleteItem[])
    .map((item) => item.adresse)
    .filter((a): a is DawaAddress => !!a);
}

async function datavask(query: string): Promise<AddressSuggestion[]> {
  const data = (await dawaGet(
    `/datavask/adresser?betegnelse=${encodeURIComponent(query)}`,
  )) as DawaVaskResponse;
  const confidence = kategoriToConfidence(data?.kategori);
  const results = Array.isArray(data?.resultater) ? data.resultater : [];
  return results
    .map((r) => r.aktueladresse ?? r.adresse)
    .filter((a): a is DawaAddress => !!a)
    .slice(0, 8)
    .map((a) => toSuggestion(a, confidence, 'datavask'));
}

export type LookupStatus = 'ok' | 'empty' | 'unavailable';

export interface LookupResult {
  suggestions: AddressSuggestion[];
  status: LookupStatus;
}

/**
 * Slå adresser op (autocomplete + datavask-fallback) og rapportér status, så
 * UI kan skelne mellem "ingen forslag" og "opslag utilgængeligt".
 */
export async function lookupAddresses(query: string): Promise<LookupResult> {
  const q = query.trim();
  if (q.length < 3) return { suggestions: [], status: 'empty' };
  try {
    const addresses = await autocomplete(q);
    let suggestions = addresses.map((a) =>
      toSuggestion(a, a.husnr ? 'high' : 'low', 'autocomplete'),
    );
    if (!suggestions.some((s) => s.houseNumber)) {
      try {
        const washed = await datavask(q);
        if (washed.length > 0) suggestions = washed;
      } catch {
        // datavask-fejl: behold autocomplete-resultatet.
      }
    }
    return { suggestions, status: suggestions.length > 0 ? 'ok' : 'empty' };
  } catch (error) {
    if (error instanceof AddressNetworkError) return { suggestions: [], status: 'unavailable' };
    return { suggestions: [], status: 'empty' };
  }
}

/**
 * Bagudkompatibel: returnér KUN forslag (tom liste ved fejl). Bruges fortsat
 * andre steder. Brug lookupAddresses, hvis du har brug for status.
 */
export async function searchAddressSuggestions(query: string): Promise<AddressSuggestion[]> {
  return (await lookupAddresses(query)).suggestions;
}

// --- Lokal validering (fallback når backend er slået fra) --------------------

export interface LocalValidationResult {
  valid: boolean;
  confidence: AddressConfidence;
  normalizedAddress?: {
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
  };
  suggestions?: AddressSuggestion[];
  message?: string;
}

function toNormalized(a: DawaAddress): LocalValidationResult['normalizedAddress'] {
  const streetName = a.vejnavn ?? '';
  const houseNumber = a.husnr ?? '';
  const postalCode = a.postnr ?? '';
  return {
    id: a.id ?? '',
    label: label(a),
    streetName,
    houseNumber,
    postalCode,
    city: a.postnrnavn ?? '',
    municipality: a.kommunekode,
    latitude: typeof a.y === 'number' ? a.y : undefined,
    longitude: typeof a.x === 'number' ? a.x : undefined,
    normalizedKey: buildAddressKey(streetName, houseNumber, postalCode),
  };
}

/**
 * Validér en adresse lokalt (samme logik som backend): primært på vejnavn +
 * husnummer, indsnævr kun på postnr/by hvis det hjælper (by kan være lokalområde).
 */
export async function validateAddressLocal(input: {
  query?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
}): Promise<LocalValidationResult> {
  const street = (input.streetName ?? '').trim();
  const house = (input.houseNumber ?? '').trim();
  const postal = (input.postalCode ?? '').trim();
  const city = (input.city ?? '').trim();
  const query =
    (input.query ?? '').trim() ||
    [street, house, postal, city].filter(Boolean).join(' ').trim();

  if (!query && !(street && house)) {
    return { valid: false, confidence: 'none', message: 'Angiv en adresse.' };
  }

  try {
    const coreQuery = street && house ? `${street} ${house}${postal ? ` ${postal}` : ''}` : query;
    let full = (await autocomplete(coreQuery)).filter((a) => a.husnr);

    if (full.length > 1 && postal) {
      const byPostal = full.filter(
        (a) => normalizePostalCode(a.postnr) === normalizePostalCode(postal),
      );
      if (byPostal.length > 0) full = byPostal;
    }
    if (full.length > 1 && city) {
      const byCity = full.filter(
        (a) => looselyEquals(a.postnrnavn, city) || looselyEquals(a.supplerendebynavn ?? '', city),
      );
      if (byCity.length > 0) full = byCity;
    }

    if (full.length === 1) {
      return { valid: true, confidence: 'high', normalizedAddress: toNormalized(full[0]) };
    }
    if (full.length > 1) {
      return {
        valid: false,
        confidence: 'medium',
        suggestions: full.slice(0, 8).map((a) => toSuggestion(a, 'medium', 'autocomplete')),
        message: 'Flere mulige adresser – vælg den rigtige.',
      };
    }

    const washed = await datavask(query).catch(() => [] as AddressSuggestion[]);
    if (washed.length > 0) {
      return {
        valid: false,
        confidence: washed[0].confidence ?? 'low',
        suggestions: washed,
        message: 'Mente du en af disse adresser?',
      };
    }

    return {
      valid: false,
      confidence: 'none',
      message: 'Adressen kunne ikke verificeres – du kan stadig gemme manuelt.',
    };
  } catch (error) {
    if (error instanceof AddressNetworkError) {
      return {
        valid: false,
        confidence: 'none',
        message:
          'Adresseopslag er midlertidigt utilgængeligt (tjek internet, eller aktivér backend). Du kan stadig gemme manuelt.',
      };
    }
    return {
      valid: false,
      confidence: 'none',
      message: 'Adressen kunne ikke verificeres – du kan stadig gemme manuelt.',
    };
  }
}

/** Stabil match-nøgle ud fra vejnavn, husnummer og postnummer. */
export function createAddressKey(
  street: string,
  houseNumber: string,
  postalCode: string,
): string {
  return buildAddressKey(street, houseNumber, postalCode);
}

/** Normaliser en adresse til en NormalizedAddress (uændret API fra STEP 2). */
export function normalizeAddressInput(address: {
  id?: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  latitude?: number;
  longitude?: number;
}): NormalizedAddress {
  return {
    id: address.id,
    street: address.street.trim(),
    houseNumber: address.houseNumber.trim(),
    postalCode: address.postalCode.trim(),
    city: address.city,
    normalizedKey: createAddressKey(address.street, address.houseNumber, address.postalCode),
    latitude: address.latitude,
    longitude: address.longitude,
  };
}

export { houseNumberDigits };
