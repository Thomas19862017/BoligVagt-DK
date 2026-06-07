// BBR-service (backend, STEP 11) – offentlige ejendomsdata.
//
// BBR (Bygnings- og Boligregistret) er offentlige grunddata om bygninger/boliger.
// Det er IKKE salgsstatus, og det er ikke Boligsiden. To modes:
//
//   * BBR_USE_MOCK=true  -> realistiske, men OPDIGTEDE BBR-data, så vi kan teste
//     UI-flowet uden en rigtig Datafordeler-nøgle.
//   * BBR_USE_MOCK=false -> live-ready: kræver BBR_API_BASE_URL + BBR_API_KEY.
//     Mangler de, svarer vi venligt (not_configured) uden at crashe. Selve
//     Datafordeler-kaldet er forberedt som struktur (vi gætter ikke endpoints).
//
// VIGTIGT: Credentials ligger KUN i backend/.env – ALDRIG i appen. Ingen secrets
// hardkodes her.

import {
  BBR,
  DATAFORDELER,
  isBbrConfigured,
  isDatafordelerConfigured,
} from '../config/env';
import {
  BbrBuilding,
  BbrLookupResponse,
  BbrLookupTrace,
  BbrPropertyData,
  BbrProvider,
  BbrUnit,
} from '../types';
import { logger } from '../utils/logger';
import { buildAddressKey } from '../utils/normalize';
import { resolveHusnummerId } from './addressLiveService';

export interface BbrLookupInput {
  dreamHomeId?: string;
  officialAddressId?: string;
  husnummerId?: string; // STEP 13: cached husnummer-id (springer DAWA-opslag over)
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
  municipality?: string;
}

export interface BbrStatus {
  enabled: boolean;
  configured: boolean; // har live-credentials
  useMock: boolean;
  provider: string;
}

/** Aktuel BBR-status (bruges af /health og app-Settings). */
export function getBbrStatus(): BbrStatus {
  return {
    enabled: BBR.ENABLED,
    configured: isBbrConfigured(),
    useMock: BBR.USE_MOCK,
    provider: BBR.PROVIDER,
  };
}

/**
 * Hoved-indgang: slå BBR-data op for en adresse. Crasher aldrig.
 *
 * Flow (STEP 11+):
 *   1) Find husnummer-id (adgangsadresse-id) via DAWA.
 *   2) Kald den isolerede live-service backendbbr (/api/bbr/by-husnummer/{id}).
 *   3) Returnér ÆGTE mappedData (source: "datafordeler_bbr").
 * Hvis live fejler returneres en TYDELIG fejl – ALDRIG mock-tal som om de var
 * ægte. Mock bruges KUN hvis BBR_USE_MOCK=true (eksplicit dev-fallback), og
 * markeres altid med source: "mock" / badge: "Prototype/mockdata".
 */
export async function lookupBbrByAddress(input: BbrLookupInput): Promise<BbrLookupResponse> {
  try {
    if (!BBR.ENABLED) {
      return { status: 'disabled', message: 'BBR er slået fra i backend (BBR_ENABLED=false).' };
    }

    const hasAddress = Boolean(
      input.officialAddressId ||
        ((input.streetName ?? '').trim() && (input.houseNumber ?? '').trim()),
    );
    if (!hasAddress) {
      return {
        status: 'not_found',
        message: 'Mangler adresse til BBR-opslag (vejnavn + husnummer eller officialAddressId).',
      };
    }

    if (BBR.LIVE_ENABLED) {
      // Brug cached husnummer-id hvis appen sender det – ellers slå op via DAWA.
      const husnummerId =
        (input.husnummerId && input.husnummerId.trim()) || (await resolveHusnummerId(input));
      if (!husnummerId) {
        if (BBR.USE_MOCK) {
          return mockResponse(input, 'Kunne ikke finde husnummer-id – viser mockdata (dev).');
        }
        return {
          status: 'not_found',
          message:
            'Kunne ikke finde husnummer-id (adgangsadresse) for adressen i DAWA. Ingen mock-tal returneret.',
        };
      }

      const live = await fetchFromBackendbbr(husnummerId);
      if (live.ok && live.body) {
        const data = mapLiveToPropertyData(live.body, input, husnummerId);
        logger.info(
          `BBR live OK: husnummerId=${husnummerId} bygninger=${data.buildings.length} ` +
            `enheder=${data.units.length} boligareal=${data.debug?.boligareal} ` +
            `bebygget=${data.debug?.bebyggetAreal}`,
        );
        return { status: 'available', data };
      }

      // Live fejlede – ingen falske tal.
      if (BBR.USE_MOCK) {
        return mockResponse(input, `Live BBR fejlede (${live.error ?? 'ukendt'}) – viser mockdata (dev).`);
      }
      return {
        status: 'error',
        message: `Live BBR-opslag fejlede: ${live.error ?? 'ukendt fejl'}. (Ingen mock-tal returneret.)`,
      };
    }

    // Live slået fra.
    if (BBR.USE_MOCK) return mockResponse(input);
    return {
      status: 'not_configured',
      message: 'Live BBR er slået fra (BBR_LIVE_ENABLED=false) og mock er ikke aktiveret.',
    };
  } catch (error) {
    logger.error('BBR-opslag fejlede:', error instanceof Error ? error.message : String(error));
    return { status: 'error', message: 'BBR-opslag fejlede venligt. Prøv igen senere.' };
  }
}

/** Pak mockdata ind med tydelig source/badge (kun dev-fallback). */
function mockResponse(input: BbrLookupInput, note?: string): BbrLookupResponse {
  const data = getMockBbrDataForAddress(input);
  return { status: data.status, data, message: note };
}

// --- Datafordeler / BBRPublic (rigtig tjeneste-test) ------------------------

export interface DatafordelerTestResult {
  ok: boolean;
  httpStatus: number;
  configured: boolean;
  url: string; // MASKERET – aldrig med rigtige credentials
  data?: unknown;
  message?: string;
}

/**
 * Test-kald mod den rigtige BBRPublic-tjeneste på Datafordeleren:
 *   GET {base}/bygning?username=...&password=...&format=json&count=true&status=6
 *
 * Kører KUN server-side. Credentials kommer fra backendens .env og logges ALDRIG.
 * Returnerer rå JSON fra Datafordeler (eller en venlig fejl uden credentials).
 */
export async function testDatafordelerBbrBygning(): Promise<DatafordelerTestResult> {
  // Maskeret URL til visning/log – uden rigtige credentials.
  const maskedUrl = `${DATAFORDELER.BBR_BASE_URL}/bygning?username=***&password=***&format=json&count=true&status=6`;

  if (!isDatafordelerConfigured()) {
    return {
      ok: false,
      httpStatus: 0,
      configured: false,
      url: maskedUrl,
      message:
        'Datafordeler-tjenestebruger mangler. Sæt DATAFORDELER_USERNAME + DATAFORDELER_PASSWORD i backend/.env (aldrig i appen).',
    };
  }

  const realUrl =
    `${DATAFORDELER.BBR_BASE_URL}/bygning` +
    `?username=${encodeURIComponent(DATAFORDELER.USERNAME)}` +
    `&password=${encodeURIComponent(DATAFORDELER.PASSWORD)}` +
    `&format=json&count=true&status=6`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(realUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'BoligVagtDK-Backend/1.0' },
    });
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 2000) };
    }
    logger.info(`Datafordeler BBR test: HTTP ${res.status}`); // logger ALDRIG credentials
    return {
      ok: res.ok,
      httpStatus: res.status,
      configured: true,
      url: maskedUrl,
      data,
      message: res.ok ? undefined : `Datafordeler svarede HTTP ${res.status}.`,
    };
  } catch (error) {
    logger.error(
      'Datafordeler BBR test fejlede:',
      error instanceof Error ? error.message : String(error),
    );
    return {
      ok: false,
      httpStatus: 0,
      configured: true,
      url: maskedUrl,
      message: 'Kunne ikke nå Datafordeler. Tjek netværk og tjenestebruger-credentials.',
    };
  } finally {
    clearTimeout(timer);
  }
}

// --- Live via backendbbr (port 3002) ----------------------------------------

interface BackendbbrBody {
  ok: boolean;
  husnummerId: string;
  httpStatus?: { bygning?: number; enhed?: number; grund?: number };
  errors?: string[];
  resolvedAddress?: Record<string, any>;
  mappedData?: Record<string, any>;
  rawData?: { bygning?: unknown; enhed?: unknown; grund?: unknown };
}

/** Kald den isolerede backendbbr-service for ægte BBR-data. */
async function fetchFromBackendbbr(
  husnummerId: string,
): Promise<{ ok: boolean; status: number; body?: BackendbbrBody; error?: string }> {
  const url = `${BBR.BBRBBR_BASE_URL}/api/bbr/by-husnummer/${encodeURIComponent(husnummerId)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    logger.info(`BBR live-kald -> ${url}`);
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    const body = (await res.json().catch(() => undefined)) as BackendbbrBody | undefined;
    if (!res.ok || !body?.ok) {
      const error =
        (body?.errors && body.errors.join('; ')) ||
        `backendbbr svarede HTTP ${res.status}`;
      return { ok: false, status: res.status, body, error };
    }
    return { ok: true, status: res.status, body };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: `Kunne ikke nå backendbbr på ${BBR.BBRBBR_BASE_URL} (kører den på port 3002?).`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function toNum(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/** Tekst fra en {code,label} fra backendbbr (fall back til "kode X"). */
function labelOrCode(cl: any): string | undefined {
  if (!cl) return undefined;
  if (cl.label) return cl.label;
  return cl.code ? `kode ${cl.code}` : undefined;
}

/** backendbbr's strukturerede bygning -> appens BbrBuilding (med primær/sekundær). */
function toAppBuilding(mb: any, category: 'primary' | 'secondary'): BbrBuilding {
  return {
    buildingId: mb?.buildingId,
    buildingNumber: mb?.buildingNumber,
    usage: mb?.anvendelse?.code || undefined,
    usageText: mb?.anvendelse?.label,
    buildYear: toNum(mb?.buildYear),
    renovationYear: toNum(mb?.renovationYear),
    livingArea: toNum(mb?.boligareal),
    buildingArea: toNum(mb?.bebyggetAreal),
    totalArea: toNum(mb?.bygningsareal),
    floors: toNum(mb?.etager),
    roofMaterial: labelOrCode(mb?.tagmateriale),
    outerWallMaterial: labelOrCode(mb?.ydervæg),
    heating: labelOrCode(mb?.opvarmning),
    category,
  };
}

function toAppUnit(mu: any): BbrUnit {
  return {
    unitId: mu?.unitId,
    usage: mu?.anvendelse?.code || undefined,
    usageText: mu?.anvendelse?.label,
    livingArea: toNum(mu?.areal),
    rooms: toNum(mu?.værelser),
    toiletCount: toNum(mu?.antalToiletter),
    bathroomCount: toNum(mu?.antalBadeværelser),
  };
}

/**
 * Map backendbbr-svaret til appens BbrPropertyData (ÆGTE data).
 * Bruger backendbbr's strukturerede mappedData (primaryBuilding/secondaryBuildings
 * + centrale kode-labels) – ingen re-labeling her.
 */
function mapLiveToPropertyData(
  body: BackendbbrBody,
  input: BbrLookupInput,
  husnummerId: string,
): BbrPropertyData {
  const md: any = body.mappedData ?? {};
  const primary = md.primaryBuilding ? toAppBuilding(md.primaryBuilding, 'primary') : null;
  const secondaries: BbrBuilding[] = Array.isArray(md.secondaryBuildings)
    ? md.secondaryBuildings.map((b: any) => toAppBuilding(b, 'secondary'))
    : [];
  const buildings = primary ? [primary, ...secondaries] : secondaries;
  const units: BbrUnit[] = Array.isArray(md.units) ? md.units.map(toAppUnit) : [];

  const addressLabel =
    [
      `${(input.streetName ?? '').trim()} ${(input.houseNumber ?? '').trim()}`.trim(),
      `${(input.postalCode ?? '').trim()} ${(input.city ?? '').trim()}`.trim(),
    ]
      .filter(Boolean)
      .join(', ') || 'Ukendt adresse';

  const grundareal = toNum(md.grundareal);
  const ra = (body.resolvedAddress ?? {}) as Record<string, any>;
  const warnings: string[] = Array.isArray(md.warnings) ? md.warnings : [];
  const confidence: BbrLookupTrace['confidence'] = md.confidence ?? 'none';

  // STEP 15: byg lookupTrace (adresse -> BBR).
  const lookupTrace: BbrLookupTrace = {
    inputAddress: addressLabel,
    usedOfficialAddressId: input.officialAddressId,
    usedHusnummerId: husnummerId,
    usedAdgangsadresseId: husnummerId,
    usedBbrLookupKey: input.husnummerId ? 'husnummerId (cache)' : 'adresse -> DAWA',
    resolvedAddressLabel: ra.label,
    resolvedStreetName: ra.streetName,
    resolvedHouseNumber: ra.houseNumber,
    resolvedPostalCode: ra.postalCode,
    resolvedCity: ra.city,
    resolvedSupplementaryCity: ra.supplementaryCity,
    resolvedMunicipality: ra.municipality,
    resolvedLatitude: toNum(ra.latitude),
    resolvedLongitude: toNum(ra.longitude),
    grundarealSource: md.grundarealSource,
    buildingsReturnedCount: buildings.length,
    residentialBuildingsCount:
      typeof md.residentialBuildingsCount === 'number' ? md.residentialBuildingsCount : 0,
    secondaryBuildingsCount: secondaries.length,
    unitsReturnedCount: units.length,
    primaryBuildingId: md.primaryBuildingId,
    primarySelectionReason: md.primarySelectionReason ?? '',
    confidence,
    warnings,
    rawIds: md.bbrIds,
  };

  return {
    id: `bbr_${husnummerId}`,
    dreamHomeId: input.dreamHomeId,
    officialAddressId: input.officialAddressId,
    fetchedAt: new Date().toISOString(),
    provider: 'datafordeler',
    source: 'datafordeler_bbr',
    badge: 'BBR-data fra Datafordeler',
    status: 'available',
    addressLabel,
    municipality: input.municipality,
    buildings,
    units,
    secondaryBuildingCount: typeof md.secondaryBuildingCount === 'number'
      ? md.secondaryBuildingCount
      : secondaries.length,
    confidence,
    warnings,
    lookupTrace,
    landParcels: typeof grundareal === 'number' ? [{ area: grundareal }] : undefined,
    raw: body.rawData,
    sourceAttribution: 'BBR / offentlige grunddata via Datafordeleren (live).',
    debug: {
      backend: BBR.BBRBBR_BASE_URL,
      husnummerId,
      primaryBuildingId: md.primaryBuildingId,
      antalBygninger: buildings.length,
      secondaryBuildingCount: typeof md.secondaryBuildingCount === 'number'
        ? md.secondaryBuildingCount
        : secondaries.length,
      antalEnheder: units.length,
      boligareal: md.boligareal,
      bebyggetAreal: md.bebyggetAreal,
      grundareal: md.grundareal ?? null,
      grundarealSource: md.grundarealSource,
      notes: md.noter,
    },
  };
}

/**
 * Map et råt Datafordeler/BBR-svar til vores BbrPropertyData. Bruges af live-
 * integrationen senere. Best-effort og defensiv (alle felter kan mangle).
 */
export function normalizeBbrResponse(
  raw: unknown,
  context: { input: BbrLookupInput; addressLabel: string },
): BbrPropertyData {
  const r = (raw ?? {}) as Record<string, any>;
  const buildings = Array.isArray(r.bygninger) ? r.bygninger : [];
  const units = Array.isArray(r.enheder) ? r.enheder : [];
  return {
    id: `bbr_${buildAddressKey(context.input.streetName ?? '', context.input.houseNumber ?? '', context.input.postalCode ?? '') || 'ukendt'}`,
    dreamHomeId: context.input.dreamHomeId,
    officialAddressId: context.input.officialAddressId,
    fetchedAt: new Date().toISOString(),
    provider: 'datafordeler',
    status: 'available',
    addressLabel: context.addressLabel,
    municipality: context.input.municipality,
    buildings: buildings.map((b: any) => ({
      buildingId: b?.id_lokalId,
      usage: b?.byg021BygningensAnvendelse,
      buildYear: numberOrUndefined(b?.byg026Opførelsesår),
      livingArea: numberOrUndefined(b?.byg038SamletBygningsareal),
    })),
    units: units.map((u: any) => ({
      unitId: u?.id_lokalId,
      usage: u?.enh020EnhedensAnvendelse,
      livingArea: numberOrUndefined(u?.enh026EnhedensSamledeAreal),
    })),
    raw,
    sourceAttribution: 'BBR / offentlige grunddata via Datafordeleren.',
  };
}

function numberOrUndefined(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

// --- Mock-data ---------------------------------------------------------------

/** Byg realistiske, men opdigtede BBR-data ud fra adressen. */
export function getMockBbrDataForAddress(input: BbrLookupInput): BbrPropertyData {
  const street = (input.streetName ?? '').trim();
  const houseNumber = (input.houseNumber ?? '').trim();
  const postalCode = (input.postalCode ?? '').trim();
  const city = (input.city ?? '').trim();

  const addressLabel =
    [`${street} ${houseNumber}`.trim(), `${postalCode} ${city}`.trim()]
      .filter(Boolean)
      .join(', ') || 'Ukendt adresse';

  const base = {
    id: `bbr_${buildAddressKey(street, houseNumber, postalCode) || 'ukendt'}`,
    dreamHomeId: input.dreamHomeId,
    officialAddressId: input.officialAddressId,
    fetchedAt: new Date().toISOString(),
    provider: 'mock' as BbrProvider,
    source: 'mock' as const,
    badge: 'Prototype/mockdata',
    status: 'available' as const,
    addressLabel,
    raw: { mock: true, input },
    sourceAttribution:
      'Mockdata (prototype). Erstattes senere af BBR / offentlige grunddata via Datafordeleren.',
  };

  const key = `${street} ${postalCode} ${city}`.toLowerCase();

  // Skolevangsvej / Sall / 8450 Hammel -> fritliggende parcelhus på landet.
  if (
    key.includes('skolevangsvej') ||
    postalCode === '8450' ||
    key.includes('hammel') ||
    key.includes('sall')
  ) {
    return {
      ...base,
      municipality: input.municipality ?? '0710',
      buildings: [
        {
          buildingId: 'mock-byg-1',
          buildingNumber: '1',
          usage: '120',
          usageText: 'Fritliggende enfamiliehus (parcelhus)',
          buildYear: 1968,
          renovationYear: 2004,
          livingArea: 148,
          buildingArea: 132,
          totalArea: 164,
          floors: 1,
          roofMaterial: 'Tegl',
          outerWallMaterial: 'Mursten',
        },
        {
          buildingId: 'mock-byg-2',
          buildingNumber: '2',
          usage: '910',
          usageText: 'Garage',
          buildYear: 1972,
          buildingArea: 38,
          floors: 1,
          roofMaterial: 'Fibercement (bølgeplader)',
          outerWallMaterial: 'Mursten',
        },
      ],
      units: [
        {
          unitId: 'mock-enh-1',
          usage: '120',
          usageText: 'Bolig i fritliggende enfamiliehus',
          livingArea: 148,
          rooms: 5,
          toilet: 'Vandskyllende toilet i boligenheden',
          bathroom: 'Badeværelse i boligenheden',
        },
      ],
      landParcels: [{ parcelId: 'mock-matr-1', area: 1123, zoning: 'Landzone' }],
    };
  }

  // Søndergade / Randers -> ældre etagebolig (lejlighed).
  if (
    key.includes('søndergade') ||
    key.includes('sondergade') ||
    key.includes('randers') ||
    postalCode === '8900' ||
    postalCode === '8700'
  ) {
    return {
      ...base,
      municipality: input.municipality ?? '0730',
      buildings: [
        {
          buildingId: 'mock-byg-1',
          buildingNumber: '1',
          usage: '140',
          usageText: 'Etagebolig (flerfamiliehus)',
          buildYear: 1921,
          renovationYear: 1998,
          livingArea: 612,
          buildingArea: 168,
          totalArea: 780,
          floors: 4,
          roofMaterial: 'Tegl',
          outerWallMaterial: 'Mursten',
        },
      ],
      units: [
        {
          unitId: 'mock-enh-1',
          usage: '140',
          usageText: 'Bolig i etageejendom (lejlighed)',
          livingArea: 84,
          rooms: 3,
          toilet: 'Vandskyllende toilet i boligenheden',
          bathroom: 'Badeværelse i boligenheden',
        },
      ],
      landParcels: [{ parcelId: 'mock-matr-1', area: 421, zoning: 'Byzone' }],
    };
  }

  // Generisk realistisk villa for ukendte adresser.
  return {
    ...base,
    municipality: input.municipality,
    buildings: [
      {
        buildingId: 'mock-byg-1',
        buildingNumber: '1',
        usage: '120',
        usageText: 'Fritliggende enfamiliehus (parcelhus)',
        buildYear: 1985,
        livingArea: 132,
        buildingArea: 124,
        totalArea: 132,
        floors: 1,
        roofMaterial: 'Tegl',
        outerWallMaterial: 'Mursten',
      },
    ],
    units: [
      {
        unitId: 'mock-enh-1',
        usage: '120',
        usageText: 'Bolig i fritliggende enfamiliehus',
        livingArea: 132,
        rooms: 4,
        toilet: 'Vandskyllende toilet i boligenheden',
        bathroom: 'Badeværelse i boligenheden',
      },
    ],
    landParcels: [{ parcelId: 'mock-matr-1', area: 760, zoning: 'Byzone' }],
  };
}
