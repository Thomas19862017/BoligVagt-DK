// Live adresse-service (backend, STEP 10 + STEP 10B-fix).
//
// Adresseopslag bruger officielle/offentlige danske adressedata (DAWA, hostet på
// Dataforsyningen). Adapteren er ISOLERET her, så vi senere kan skifte udbyder
// uden at ændre routes/app.
//
// STEP 10B-fix og forbedringer:
//   * Korrekt base-URL (api.dataforsyningen.dk – api.dawa.dk svarer 404).
//   * Robust fallback mellem flere base-URL'er; logger hvilken der bruges.
//   * Autocomplete er hovedflowet (kræver IKKE postnummer).
//   * Datavask/fuzzy fallback ved stavefejl/ingen autocomplete-resultater.
//   * Validate accepterer både fritekst (query) og strukturerede felter.
//
// Danske adresser kan have supplerende bynavn/lokalområde (fx "Sall"), mens
// officiel postby kan være en anden (fx "8450 Hammel"). Derfor bruges
// officialAddressId/normalizedKey som sandhed – ikke brugerens fritekst-by.
//
// VIGTIGT: Kun adressedata – IKKE salgsannoncer. Ingen scraping.

import { ADDRESS } from '../config/env';
import {
  AddressConfidence,
  AddressValidationResult,
  OfficialAddressDetails,
  OfficialAddressSuggestion,
} from '../types';
import { logger } from '../utils/logger';
import { buildAddressKey, looselyEquals, normalizePostalCode } from '../utils/normalize';

export class AddressServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AddressServiceError';
  }
}

const TIMEOUT_MS = 6000;

/**
 * Hent JSON fra et DAWA-relativt path og prøv base-URL'erne i rækkefølge.
 * Returnerer ved første base der svarer 2xx. Kaster AddressServiceError hvis
 * alle baser fejler.
 */
async function fetchJsonMultiBase(pathAndQuery: string): Promise<unknown> {
  let lastError = '';
  for (const base of ADDRESS.BASE_URLS) {
    const url = `${base}${pathAndQuery}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'BoligVagtDK-Backend/1.0',
        },
      });
      if (res.ok) {
        logger.info(`Adresseopslag via ${base}`);
        return await res.json();
      }
      lastError = `status ${res.status} fra ${base}`;
    } catch (error) {
      lastError = `${base}: ${(error as Error).message}`;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AddressServiceError(`Adressetjenesten kunne ikke nås (${lastError}).`);
}

/**
 * Find husnummer-id (= DAWA adgangsadresse-id) for en adresse. Bruges til BBR-
 * opslag (BBRPublic filtrerer bygninger på Husnummer). Returnerer null hvis
 * ikke fundet. Prøver først vejnavn+husnr(+postnr), dernæst officialAddressId.
 */
export async function resolveHusnummerId(input: {
  officialAddressId?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
}): Promise<string | null> {
  const street = (input.streetName ?? '').trim();
  const house = (input.houseNumber ?? '').trim();
  const postal = (input.postalCode ?? '').trim();

  if (street && house) {
    const q =
      `/adgangsadresser?vejnavn=${encodeURIComponent(street)}` +
      `&husnr=${encodeURIComponent(house)}` +
      (postal ? `&postnr=${encodeURIComponent(postal)}` : '') +
      `&struktur=mini`;
    try {
      const data = await fetchJsonMultiBase(q);
      if (Array.isArray(data) && data.length > 0 && (data[0] as any)?.id) {
        return String((data[0] as any).id);
      }
    } catch {
      // prøv fallback nedenfor
    }
  }

  // Fallback: slå adresse-id op og find dens adgangsadresse-id.
  if (input.officialAddressId) {
    try {
      const adr = (await fetchJsonMultiBase(
        `/adresser/${encodeURIComponent(input.officialAddressId)}`,
      )) as any;
      const id = adr?.adgangsadresse?.id ?? adr?.adgangsadresseid;
      if (id) return String(id);
    } catch {
      // ingen
    }
  }
  return null;
}

// --- Reverse geocoding ("find nær mig", STEP 14) ----------------------------

export interface ReverseAddressSuggestion extends OfficialAddressSuggestion {
  distanceMeters: number;
}

export interface ReverseGeocodeResult {
  center: { latitude: number; longitude: number };
  radiusMeters: number;
  totalCount: number;
  returnedCount: number;
  suggestions: ReverseAddressSuggestion[];
}

/** Afstand i meter mellem to koordinater (haversine). */
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Find nærliggende officielle adresser ud fra en GPS-position (DAWA).
 * Bruger cirkel-søgning (radius) og falder tilbage til nærmeste enkeltadresse.
 * Kun adressedata – ingen salgsannoncer. Kaster AddressServiceError ved netværksfejl.
 */
export async function reverseGeocodeNearby(
  latitude: number,
  longitude: number,
  radiusMeters = 50,
): Promise<ReverseGeocodeResult> {
  const r = Math.min(Math.max(Math.round(radiusMeters) || 50, 1), 500); // clamp 1..500 m
  let list: DawaAddress[] = [];

  const circle = (await fetchJsonMultiBase(
    `/adgangsadresser?cirkel=${longitude},${latitude},${r}&srid=4326&struktur=mini&per_side=30`,
  )) as unknown;
  if (Array.isArray(circle)) list = circle as DawaAddress[];

  if (list.length === 0) {
    // Fallback: nærmeste enkeltadresse (hvis intet inden for radius).
    const near = (await fetchJsonMultiBase(
      `/adgangsadresser/reverse?x=${longitude}&y=${latitude}&srid=4326&struktur=mini`,
    )) as DawaAddress | null;
    if (near && near.id) list = [near];
  }

  const suggestions: ReverseAddressSuggestion[] = list
    .map((a) => {
      const lat = typeof a.y === 'number' ? a.y : latitude;
      const lng = typeof a.x === 'number' ? a.x : longitude;
      return {
        id: a.id ?? label(a),
        label: a.betegnelse ?? label(a),
        streetName: a.vejnavn ?? '',
        houseNumber: a.husnr ?? '',
        postalCode: a.postnr ?? '',
        city: a.postnrnavn ?? '',
        municipality: a.kommunekode,
        supplementaryCity: a.supplerendebynavn ?? undefined,
        latitude: lat,
        longitude: lng,
        normalizedKey: buildAddressKey(a.vejnavn ?? '', a.husnr ?? '', a.postnr ?? ''),
        confidence: 'high' as const,
        source: 'reverse' as const,
        distanceMeters: Math.round(haversineMeters(latitude, longitude, lat, lng)),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);

  return {
    center: { latitude, longitude },
    radiusMeters: r,
    totalCount: suggestions.length,
    returnedCount: suggestions.length,
    suggestions,
  };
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

function label(a: DawaAddress): string {
  if (a.betegnelse) return a.betegnelse;
  const supp = a.supplerendebynavn ? `, ${a.supplerendebynavn}` : '';
  return `${a.vejnavn ?? ''} ${a.husnr ?? ''}${supp}, ${a.postnr ?? ''} ${a.postnrnavn ?? ''}`.trim();
}

function toSuggestion(
  a: DawaAddress,
  confidence: AddressConfidence,
  source: 'autocomplete' | 'datavask',
): OfficialAddressSuggestion {
  return {
    id: a.id ?? '',
    label: label(a),
    streetName: a.vejnavn ?? '',
    houseNumber: a.husnr ?? '',
    postalCode: a.postnr ?? '',
    city: a.postnrnavn ?? '',
    municipality: a.kommunekode,
    supplementaryCity: a.supplerendebynavn ?? undefined,
    latitude: typeof a.y === 'number' ? a.y : undefined,
    longitude: typeof a.x === 'number' ? a.x : undefined,
    normalizedKey: buildAddressKey(a.vejnavn ?? '', a.husnr ?? '', a.postnr ?? ''),
    confidence,
    source,
    raw: a,
  };
}

export function normalizeOfficialAddress(a: DawaAddress): OfficialAddressDetails {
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
    raw: a,
  };
}

// --- Autocomplete -----------------------------------------------------------

interface DawaAutocompleteItem {
  tekst: string;
  adresse?: DawaAddress;
}

/** Rå autocomplete (intern). Returnerer adresseobjekter. */
async function autocomplete(query: string): Promise<DawaAddress[]> {
  const data = await fetchJsonMultiBase(
    `/adresser/autocomplete?q=${encodeURIComponent(query)}&per_side=10&srid=4326`,
  );
  if (!Array.isArray(data)) return [];
  return (data as DawaAutocompleteItem[])
    .map((item) => item.adresse)
    .filter((a): a is DawaAddress => !!a);
}

/** Adresseforslag (autocomplete). Kræver IKKE postnummer. */
export async function searchAddressSuggestions(
  query: string,
): Promise<OfficialAddressSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const addresses = await autocomplete(q);
  const suggestions = addresses.map((a) =>
    toSuggestion(a, a.husnr ? 'high' : 'low', 'autocomplete'),
  );
  // Hvis autocomplete ikke gav konkrete (husnr-)adresser, prøv datavask.
  if (!suggestions.some((s) => s.houseNumber)) {
    try {
      const washed = await washAddressText(q);
      if (washed.length > 0) return washed;
    } catch {
      // datavask-fejl ignoreres her – autocomplete-resultatet returneres.
    }
  }
  return suggestions;
}

// --- Datavask / fuzzy -------------------------------------------------------

interface DawaVaskResult {
  adresse?: DawaAddress;
  aktueladresse?: DawaAddress;
  vaskeresultat?: { afstand?: number };
}
interface DawaVaskResponse {
  kategori?: 'A' | 'B' | 'C';
  resultater?: DawaVaskResult[];
}

function kategoriToConfidence(kat?: string): AddressConfidence {
  if (kat === 'A') return 'high';
  if (kat === 'B') return 'medium';
  if (kat === 'C') return 'low';
  return 'none';
}

/**
 * Datavask: finder nærmeste officielle adresser ved stavefejl/upræcis tekst.
 * Returnerer forslag med confidence ud fra DAWA's vaske-kategori.
 */
export async function washAddressText(query: string): Promise<OfficialAddressSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = (await fetchJsonMultiBase(
    `/datavask/adresser?betegnelse=${encodeURIComponent(q)}`,
  )) as DawaVaskResponse;
  const confidence = kategoriToConfidence(data?.kategori);
  const results = Array.isArray(data?.resultater) ? data.resultater : [];
  return results
    .map((r) => r.aktueladresse ?? r.adresse)
    .filter((a): a is DawaAddress => !!a)
    .slice(0, 8)
    .map((a) => toSuggestion(a, confidence, 'datavask'));
}

// --- Detaljer ---------------------------------------------------------------

export async function getAddressDetails(addressId: string): Promise<OfficialAddressDetails | null> {
  const id = addressId.trim();
  if (!id) return null;
  try {
    const data = (await fetchJsonMultiBase(
      `/adresser/${encodeURIComponent(id)}?struktur=mini&srid=4326`,
    )) as DawaAddress;
    if (!data || !data.id) return null;
    return normalizeOfficialAddress(data);
  } catch (error) {
    if (error instanceof AddressServiceError && /status 404/.test(error.message)) return null;
    throw error;
  }
}

// --- Validering -------------------------------------------------------------

export interface ValidateAddressInput {
  query?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
}

/** Byg en fritekst-betegnelse ud fra query eller strukturerede felter. */
function buildQuery(input: ValidateAddressInput): string {
  if (input.query && input.query.trim()) return input.query.trim();
  return [input.streetName, input.houseNumber, input.postalCode, input.city]
    .map((v) => (v ?? '').trim())
    .filter(Boolean)
    .join(' ')
    .trim();
}

/**
 * Validér en adresse (fritekst eller strukturerede felter).
 * Kræver IKKE postnummer/by – vejnavn + husnummer er nok til at finde forslag.
 *
 * Vigtigt (section 10): brugerens by kan være et supplerende bynavn/lokalområde
 * (fx "Sall"), mens den officielle postby er en anden (fx "8450 Hammel"). Derfor
 * søger vi primært på vejnavn + husnummer og indsnævrer KUN på postnr/by, hvis
 * det faktisk hjælper – så en forkert by ikke spolerer verificeringen.
 */
export async function validateAddress(
  input: ValidateAddressInput,
): Promise<AddressValidationResult> {
  const street = (input.streetName ?? '').trim();
  const house = (input.houseNumber ?? '').trim();
  const postal = (input.postalCode ?? '').trim();
  const city = (input.city ?? '').trim();
  const query = buildQuery(input);

  if (!query && !(street && house)) {
    return {
      valid: false,
      confidence: 'none',
      message: 'Angiv en adresse (query eller mindst vejnavn + husnummer).',
    };
  }

  // 1) Autocomplete – primært på vejnavn + husnummer (+ postnr hvis angivet,
  // da postnr er pålideligt; by udelades, da den kan være et lokalområde).
  const coreQuery =
    street && house ? `${street} ${house}${postal ? ` ${postal}` : ''}` : query;
  const autoAddresses = await autocomplete(coreQuery);
  let full = autoAddresses.filter((a) => a.husnr);

  // Indsnævr KUN hvis det efterlader mindst ét resultat (ellers behold alle).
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
    return {
      valid: true,
      confidence: 'high',
      normalizedAddress: normalizeOfficialAddress(full[0]),
    };
  }
  if (full.length > 1) {
    return {
      valid: false,
      confidence: 'medium',
      suggestions: full.slice(0, 8).map((a) => toSuggestion(a, 'medium', 'autocomplete')),
      message: 'Flere mulige adresser – vælg den rigtige.',
    };
  }

  // 2) Datavask/fuzzy fallback (stavefejl m.m.).
  const washed = await washAddressText(query);
  if (washed.length === 1 && washed[0].confidence === 'high') {
    // Hent detaljer for koordinater + kanoniske felter.
    const details = washed[0].id ? await getAddressDetails(washed[0].id) : null;
    return {
      valid: true,
      confidence: 'high',
      normalizedAddress: details ?? suggestionToDetails(washed[0]),
    };
  }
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
    message: 'Adressen kunne ikke verificeres. Du kan stadig gemme den manuelt.',
  };
}

/** Map et forslag til details (uden ekstra kald – fx når detaljer mangler). */
function suggestionToDetails(s: OfficialAddressSuggestion): OfficialAddressDetails {
  return {
    id: s.id,
    label: s.label,
    streetName: s.streetName,
    houseNumber: s.houseNumber,
    postalCode: s.postalCode,
    city: s.city,
    municipality: s.municipality,
    latitude: s.latitude,
    longitude: s.longitude,
    normalizedKey: buildAddressKey(s.streetName, s.houseNumber, s.postalCode),
    raw: s.raw,
  };
}
