// Datafordeler / BBRPublic-service (backendbbr).
//
// KUN ægte live-opslag mod Datafordeleren. INGEN mockdata, INGEN falske
// fallback-tal. Hvis Datafordeler fejler, returneres tydelige fejl.
//
// Credentials kommer fra backendbbr/.env og logges ALDRIG (URL'er maskeres).

import { DATAFORDELER, isDatafordelerConfigured } from '../config/env';
import {
  anvendelse,
  CodeLabel,
  isResidentialUsage,
  tag,
  varme,
  ydervaeg,
} from '../utils/bbrCodeLabels';
import { logger } from '../utils/logger';

const TIMEOUT_MS = 25000;
const DAWA_BASE = 'https://api.dataforsyningen.dk';

export interface DatafordelerCall {
  ok: boolean;
  httpStatus: number;
  url: string; // MASKERET – aldrig rigtige credentials
  data?: unknown;
  error?: string;
}

/**
 * Kald et BBRPublic-entity (fx "bygning", "enhed", "grund") med ekstra
 * query-parametre. Username/password tilføjes server-side og maskeres i log/URL.
 */
export async function callBbrEntity(
  entity: string,
  extraParams: Record<string, string>,
): Promise<DatafordelerCall> {
  const extraPairs = Object.entries(extraParams).map(
    ([k, v]) => `${k}=${encodeURIComponent(v)}`,
  );
  const maskedUrl = `${DATAFORDELER.BBR_BASE_URL}/${entity}?username=***&password=***&format=json&${extraPairs.join('&')}`;

  if (!isDatafordelerConfigured()) {
    return {
      ok: false,
      httpStatus: 0,
      url: maskedUrl,
      error:
        'Datafordeler-tjenestebruger mangler. Sæt DATAFORDELER_USERNAME + DATAFORDELER_PASSWORD i backendbbr/.env.',
    };
  }

  const realUrl =
    `${DATAFORDELER.BBR_BASE_URL}/${entity}` +
    `?username=${encodeURIComponent(DATAFORDELER.USERNAME)}` +
    `&password=${encodeURIComponent(DATAFORDELER.PASSWORD)}` +
    `&format=json` +
    (extraPairs.length ? `&${extraPairs.join('&')}` : '');

  logger.info(`Datafordeler-kald: ${maskedUrl}`); // logger KUN den maskerede URL

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(realUrl, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'BoligVagtDK-backendbbr/0.1' },
    });
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text.slice(0, 4000) };
    }
    logger.info(`Datafordeler svar (${entity}): HTTP ${res.status}`);
    if (!res.ok) {
      return {
        ok: false,
        httpStatus: res.status,
        url: maskedUrl,
        data,
        error: `Datafordeler svarede HTTP ${res.status} for "${entity}".`,
      };
    }
    return { ok: true, httpStatus: res.status, url: maskedUrl, data };
  } catch (error) {
    logger.error(
      `Datafordeler-kald (${entity}) fejlede:`,
      error instanceof Error ? error.message : String(error),
    );
    return {
      ok: false,
      httpStatus: 0,
      url: maskedUrl,
      error: 'Kunne ikke nå Datafordeler (netværk/timeout).',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Test-kald: tæl gældende bygninger (status=6). */
export function callBbrTest(): Promise<DatafordelerCall> {
  return callBbrEntity('bygning', { count: 'true', status: '6' });
}

/**
 * Hent bygning/enhed/grund for et husnummer-id.
 *
 * BBRPublic-detalje: `bygning` og `grund` filtreres på `Husnummer`, men `enhed`
 * understøtter IKKE `Husnummer` (Datafordeler svarer 400). Enheder hører til en
 * `Bygning`, så vi henter enheder pr. bygnings-id og samler dem.
 */
export async function callByHusnummer(husnummerId: string): Promise<{
  bygning: DatafordelerCall;
  enhed: DatafordelerCall;
  grund: DatafordelerCall;
}> {
  const [bygning, grund] = await Promise.all([
    callBbrEntity('bygning', { Husnummer: husnummerId }),
    callBbrEntity('grund', { Husnummer: husnummerId }),
  ]);

  // Enheder: filtrér på hver bygnings id_lokalId (ikke Husnummer).
  const bygninger = bygning.ok ? asArray(bygning.data) : [];
  const bygningIds = bygninger.map((b) => pick(b, 'id_lokalId')).filter(Boolean) as string[];
  const enhedMaskedUrl = `${DATAFORDELER.BBR_BASE_URL}/enhed?username=***&password=***&format=json&Bygning={bygningId}`;

  let enhed: DatafordelerCall;
  if (bygningIds.length === 0) {
    enhed = {
      ok: bygning.ok,
      httpStatus: bygning.ok ? 200 : 0,
      url: enhedMaskedUrl,
      data: [],
    };
  } else {
    const calls = await Promise.all(
      bygningIds.map((id) => callBbrEntity('enhed', { Bygning: id })),
    );
    const okCalls = calls.filter((c) => c.ok);
    const merged = okCalls.flatMap((c) => asArray(c.data));
    enhed = {
      ok: okCalls.length > 0,
      httpStatus: okCalls.length > 0 ? 200 : (calls[0]?.httpStatus ?? 0),
      url: enhedMaskedUrl,
      data: merged,
      error: okCalls.length > 0 ? undefined : (calls[0]?.error ?? 'Enhed kunne ikke hentes.'),
    };
  }

  return { bygning, enhed, grund };
}

// --- Hjælpere til mapping ----------------------------------------------------

/** Gør et Datafordeler-svar til en liste (uanset om det er array eller objekt). */
export function asArray(data: unknown): Record<string, any>[] {
  if (Array.isArray(data)) return data as Record<string, any>[];
  if (data && typeof data === 'object') {
    // Nogle svar pakker listen i en property (find første array-værdi).
    for (const v of Object.values(data as Record<string, unknown>)) {
      if (Array.isArray(v)) return v as Record<string, any>[];
    }
  }
  return [];
}

/** Find en værdi ud fra et stabilt nøgle-prefix (fx "byg021"), uafhængigt af æ/ø-stavning. */
function pick(obj: Record<string, any>, prefix: string): any {
  const p = prefix.toLowerCase();
  for (const k of Object.keys(obj)) {
    if (k.toLowerCase().startsWith(p)) return obj[k];
  }
  return undefined;
}

function num(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

// --- Strukturerede typer ----------------------------------------------------

export interface MappedBuilding {
  buildingId?: string;
  buildingNumber?: string;
  anvendelse: CodeLabel;
  isResidential: boolean;
  buildYear?: number;
  renovationYear?: number;
  boligareal?: number; // byg039
  bebyggetAreal?: number; // byg041
  bygningsareal?: number; // byg038
  etager?: number; // byg054 (antal etager)
  tagmateriale: CodeLabel; // byg033
  ydervæg: CodeLabel; // byg032
  opvarmning: CodeLabel; // byg056
}

export interface MappedUnit {
  unitId?: string;
  anvendelse: CodeLabel; // enh020
  areal?: number; // enh026
  værelser?: number; // enh031
  antalToiletter?: number; // enh065
  antalBadeværelser?: number; // enh066
}

export interface GrundInfo {
  grundareal: number | null;
  grundarealSource?: string;
  note?: string;
}

export interface MappedBbr {
  // Klart adskilt: primær bolig vs. øvrige bygninger.
  primaryBuilding: MappedBuilding | null;
  secondaryBuildings: MappedBuilding[];
  secondaryBuildingCount: number;
  antalBygninger: number;
  antalEnheder: number;
  units: MappedUnit[];
  // Bagudkompatible top-level felter (fra PRIMÆR bygning).
  boligareal?: number;
  bebyggetAreal?: number;
  bygningsareal?: number;
  opførelsesår?: number;
  ombygningsår?: number;
  anvendelse: CodeLabel;
  tagmateriale: CodeLabel;
  ydervæg: CodeLabel;
  opvarmning: CodeLabel;
  grundareal: number | null;
  grundarealSource?: string;
  primaryBuildingId?: string;
  bbrIds: { bygninger: string[]; enheder: string[] };
  noter: string[];
  // STEP 15: præcision/diagnose
  residentialBuildingsCount: number;
  primarySelectionReason: string;
  confidence: 'high' | 'medium' | 'low' | 'none';
  warnings: string[];
}

interface PrimaryChoice {
  building: MappedBuilding | null;
  reason: string;
  warnings: string[];
  residentialCount: number;
}

function mapBuilding(b: Record<string, any>): MappedBuilding {
  const anv = anvendelse(pick(b, 'byg021'));
  return {
    buildingId: pick(b, 'id_lokalId'),
    buildingNumber: pick(b, 'byg007') !== undefined ? String(pick(b, 'byg007')) : undefined,
    anvendelse: anv,
    isResidential: isResidentialUsage(anv.code),
    buildYear: num(pick(b, 'byg026')),
    renovationYear: num(pick(b, 'byg027')),
    boligareal: num(pick(b, 'byg039')),
    bebyggetAreal: num(pick(b, 'byg041')),
    bygningsareal: num(pick(b, 'byg038')),
    etager: num(pick(b, 'byg054')), // Antal etager
    tagmateriale: tag(pick(b, 'byg033')),
    ydervæg: ydervaeg(pick(b, 'byg032')),
    opvarmning: varme(pick(b, 'byg056')),
  };
}

function mapUnit(u: Record<string, any>): MappedUnit {
  return {
    unitId: pick(u, 'id_lokalId'),
    anvendelse: anvendelse(pick(u, 'enh020')),
    areal: num(pick(u, 'enh026')) ?? num(pick(u, 'enh027')),
    værelser: num(pick(u, 'enh031')),
    antalToiletter: num(pick(u, 'enh065')), // Antal vandskyllende toiletter
    antalBadeværelser: num(pick(u, 'enh066')), // Antal badeværelser
  };
}

const buildingScore = (b: MappedBuilding) =>
  b.boligareal ?? b.bygningsareal ?? b.bebyggetAreal ?? 0;

/**
 * Vælg primær bolig efter prioritet (STEP 15):
 *   1) Boligbygning med boligareal > 0
 *   2) Boligbygning (uden registreret boligareal)
 *   3) Største bygning som fallback (ingen boligbygning) – giver warning
 * Returnerer også begrundelse + warnings + antal boligbygninger.
 */
function choosePrimary(buildings: MappedBuilding[]): PrimaryChoice {
  if (buildings.length === 0) {
    return {
      building: null,
      reason: 'Ingen bygninger returneret',
      warnings: ['Ingen bygninger returneret for husnummeret.'],
      residentialCount: 0,
    };
  }
  const warnings: string[] = [];
  const residential = buildings.filter((b) => b.isResidential);

  if (residential.length === 1) {
    const b = residential[0];
    if ((b.boligareal ?? 0) > 0) {
      return { building: b, reason: 'Én boligbygning med boligareal', warnings, residentialCount: 1 };
    }
    warnings.push('Primær boligbygning mangler registreret boligareal.');
    return {
      building: b,
      reason: 'Én boligbygning (uden registreret boligareal)',
      warnings,
      residentialCount: 1,
    };
  }

  if (residential.length > 1) {
    warnings.push('Der er flere mulige boligbygninger på adressen/ejendommen.');
    const withArea = residential.filter((b) => (b.boligareal ?? 0) > 0);
    const pool = withArea.length > 0 ? withArea : residential;
    const b = [...pool].sort((a, c) => buildingScore(c) - buildingScore(a))[0];
    return {
      building: b,
      reason: 'Største boligbygning blandt flere mulige',
      warnings,
      residentialCount: residential.length,
    };
  }

  // Ingen boligbygning – fallback til største bygning.
  warnings.push('Ingen boligbygning fundet – valgte største bygning som fallback.');
  const b = [...buildings].sort((a, c) => buildingScore(c) - buildingScore(a))[0];
  return {
    building: b,
    reason: 'Største bygning (ingen boligbygning fundet)',
    warnings,
    residentialCount: 0,
  };
}

/** Beregn confidence ud fra antal boligbygninger og primær bygnings kvalitet. */
function computeConfidence(
  buildingsLen: number,
  residentialCount: number,
  primary: MappedBuilding | null,
): 'high' | 'medium' | 'low' | 'none' {
  if (buildingsLen === 0 || !primary) return 'none';
  if (residentialCount === 0) return 'low'; // fallback til ikke-bolig
  if (residentialCount > 1) return 'medium'; // flere mulige boligbygninger
  // Præcis én boligbygning:
  return (primary.boligareal ?? 0) > 0 ? 'high' : 'medium';
}

/**
 * Udled struktureret BBR-data. Primær bolig adskilt fra øvrige bygninger.
 * Kun ægte data – ingen gæt. grund kommer fra DAWA jordstykke (se fetchGrundareal).
 */
export function mapBbrData(
  bygninger: Record<string, any>[],
  enheder: Record<string, any>[],
  grund: GrundInfo,
): MappedBbr {
  const noter: string[] = [];
  const buildings = bygninger.map(mapBuilding);
  const units = enheder.map(mapUnit);

  const choice = choosePrimary(buildings);
  const primary = choice.building;
  const secondary = primary ? buildings.filter((b) => b !== primary) : [];

  const warnings = [...choice.warnings];
  if (choice.residentialCount > 0 && units.length === 0) {
    warnings.push('Ingen boligenheder registreret for bygningen.');
  }
  const confidence = computeConfidence(buildings.length, choice.residentialCount, primary);

  if (buildings.length === 0) {
    noter.push('Ingen bygninger returneret for husnummeret (tjek husnummer-id og status).');
  }
  if (grund.note) noter.push(grund.note);

  return {
    primaryBuilding: primary,
    secondaryBuildings: secondary,
    secondaryBuildingCount: secondary.length,
    antalBygninger: buildings.length,
    antalEnheder: units.length,
    units,
    boligareal: primary?.boligareal,
    bebyggetAreal: primary?.bebyggetAreal,
    bygningsareal: primary?.bygningsareal,
    opførelsesår: primary?.buildYear,
    ombygningsår: primary?.renovationYear,
    anvendelse: primary?.anvendelse ?? { code: '' },
    tagmateriale: primary?.tagmateriale ?? { code: '' },
    ydervæg: primary?.ydervæg ?? { code: '' },
    opvarmning: primary?.opvarmning ?? { code: '' },
    grundareal: grund.grundareal,
    grundarealSource: grund.grundarealSource,
    primaryBuildingId: primary?.buildingId,
    bbrIds: {
      bygninger: buildings.map((b) => b.buildingId).filter(Boolean) as string[],
      enheder: units.map((u) => u.unitId).filter(Boolean) as string[],
    },
    noter,
    residentialBuildingsCount: choice.residentialCount,
    primarySelectionReason: choice.reason,
    confidence,
    warnings,
  };
}

// --- Grundareal via DAWA jordstykke (offentlige data, ingen credentials) -----

async function dawaJson(pathOrUrl: string): Promise<any> {
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${DAWA_BASE}${pathOrUrl}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Hent grundareal (registreretareal) fra DAWA jordstykke ud fra husnummer-id
 * (= adgangsadresse-id). Returnerer null + note hvis det ikke kan hentes sikkert.
 * INGEN opdigtede tal.
 */
export async function fetchGrundareal(husnummerId: string): Promise<GrundInfo> {
  return (await fetchAddressAndGrund(husnummerId)).grund;
}

export interface ResolvedAddress {
  label?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
  supplementaryCity?: string;
  municipality?: string;
  latitude?: number;
  longitude?: number;
}

/**
 * Hent BÅDE den resolvede adresse (til diagnose/trace) og grundareal fra DAWA
 * ud fra husnummer-id (= adgangsadresse-id). Ét opslag mod adgangsadressen.
 * INGEN opdigtede tal – grundareal er null hvis det ikke kan hentes sikkert.
 */
export async function fetchAddressAndGrund(
  husnummerId: string,
): Promise<{ grund: GrundInfo; resolved: ResolvedAddress }> {
  const adr = await dawaJson(`/adgangsadresser/${encodeURIComponent(husnummerId)}`);

  const resolved: ResolvedAddress = adr
    ? {
        label: adr.adressebetegnelse,
        streetName: adr.vejstykke?.navn,
        houseNumber: adr.husnr,
        postalCode: adr.postnummer?.nr,
        city: adr.postnummer?.navn,
        supplementaryCity: adr.supplerendebynavn ?? undefined,
        municipality: adr.kommune?.kode,
        longitude: num(adr.adgangspunkt?.koordinater?.[0]),
        latitude: num(adr.adgangspunkt?.koordinater?.[1]),
      }
    : {};

  const href: string | undefined = adr?.jordstykke?.href;
  if (!href) {
    return {
      resolved,
      grund: { grundareal: null, note: 'Grundareal: ingen jordstykke/matrikel knyttet til adressen i DAWA.' },
    };
  }
  const js = await dawaJson(href);
  const areal = num(js?.registreretareal);
  if (typeof areal === 'number') {
    return { resolved, grund: { grundareal: areal, grundarealSource: 'dawa_jordstykke' } };
  }
  return {
    resolved,
    grund: {
      grundareal: null,
      note: 'Grundareal: jordstykke fundet, men uden registreretareal (ingen opdigtede tal).',
    },
  };
}
