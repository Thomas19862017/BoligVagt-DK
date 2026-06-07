// Register over alle datakilder i appen (STEP 2).
//
// Her samler vi alle kilder ét sted. Hver kildes "enabled/mode" kan overstyres
// lokalt af brugeren (gemmes via storageService). Strukturen er klar til et
// senere admin-UI uden at resten af appen skal ændres.
//
// Når du senere tilføjer fx Boliga, Home, EDC, Nybolig, Danbolig, Estate eller
// LokalBolig, importerer du dem og lægger dem i ALL_SOURCES.

import { loadSourceSettings, saveSourceSettings } from '../services/storageService';
import { PropertyListing, SourceMode, SourceSetting } from '../types';
import { boligsidenSource } from './boligsidenSource';
import { johnFrandsenSource } from './johnFrandsenSource';
import { mockSource } from './mockSource';
import { DataSource } from './types';

/**
 * Alle kendte kilder (også dem der er slået fra).
 * STEP 3: Boligsiden er nu PRIMÆR kilde og står først.
 */
export const ALL_SOURCES: DataSource[] = [
  boligsidenSource, // primær
  mockSource, // generisk testkilde
  johnFrandsenSource, // deaktiveret som standard (fremtidig kilde/eksempel)
  // TODO (senere): boligaSource, homeSource, edcSource, nyboligSource,
  // danboligSource, estateSource, lokalBoligSource, ...
];

// Lokale overstyringer (til/fra + mode) pr. kilde. Hydreres fra storage ved
// opstart via initSourceSettings().
let overrides: SourceSetting[] = [];

/** Indlæs gemte kilde-indstillinger (kald én gang ved app-start). */
export async function initSourceSettings(): Promise<void> {
  overrides = await loadSourceSettings();
}

function overrideFor(sourceId: string): SourceSetting | undefined {
  return overrides.find((o) => o.sourceId === sourceId);
}

/** Effektiv "enabled" for en kilde (overstyring vinder over default). */
function isSourceEnabled(source: DataSource): boolean {
  const o = overrideFor(source.id);
  return o ? o.enabled : source.enabled;
}

/** Effektiv mode for en kilde. */
function sourceMode(source: DataSource): SourceMode {
  const o = overrideFor(source.id);
  return o?.mode ?? source.mode ?? (source.enabled ? 'mock' : 'disabled');
}

/** Find en kilde ud fra id. */
export function getSourceById(sourceId: string): DataSource | undefined {
  return ALL_SOURCES.find((s) => s.id === sourceId);
}

/** Kun de kilder, der er slået til (efter evt. lokale overstyringer). */
export function getEnabledSources(): DataSource[] {
  return ALL_SOURCES.filter(isSourceEnabled);
}

/** Er der overhovedet nogen aktive kilder? Bruges til "Ingen aktive datakilder". */
export function hasEnabledSources(): boolean {
  return getEnabledSources().length > 0;
}

/** Kilder + deres aktuelle effektive tilstand (til UI). */
export interface SourceState {
  id: string;
  name: string;
  enabled: boolean;
  mode: SourceMode;
}

export function getSourceStates(): SourceState[] {
  return ALL_SOURCES.map((s) => ({
    id: s.id,
    name: s.name,
    enabled: isSourceEnabled(s),
    mode: sourceMode(s),
  }));
}

/** Slå en kilde til/fra og gem valget lokalt. */
export async function setSourceEnabled(
  sourceId: string,
  enabled: boolean,
): Promise<void> {
  const source = getSourceById(sourceId);
  const existing = overrideFor(sourceId);
  const mode: SourceMode = enabled ? source?.mode ?? 'mock' : 'disabled';
  if (existing) {
    existing.enabled = enabled;
    existing.mode = mode;
  } else {
    overrides.push({ sourceId, enabled, mode });
  }
  await saveSourceSettings(overrides);
}

/** Resultat af at hente fra alle slåede-til kilder. */
export interface FetchAllResult {
  listings: PropertyListing[];
  sourcesScanned: string[]; // navne på kilder der blev scannet
  sourceIds: string[]; // id'er på kilder der blev scannet (STEP 3)
  errors: string[];
}

/**
 * Henter annoncer fra ALLE slåede-til kilder og samler dem.
 * Hvis en enkelt kilde fejler, fortsætter de andre, og fejlen registreres.
 */
export async function fetchAllListingsFromEnabledSources(): Promise<FetchAllResult> {
  const sources = getEnabledSources();
  const listings: PropertyListing[] = [];
  const sourcesScanned: string[] = [];
  const sourceIds: string[] = [];
  const errors: string[] = [];

  await Promise.all(
    sources.map(async (source) => {
      try {
        const fetched = await source.fetchListings();
        listings.push(...fetched);
        sourcesScanned.push(source.name);
        sourceIds.push(source.id);
      } catch (error) {
        const message = `Kilde "${source.name}" fejlede`;
        console.warn(message, error);
        errors.push(message);
      }
    }),
  );

  return { listings, sourcesScanned, sourceIds, errors };
}

/**
 * Bagudkompatibel hjælper: returnér blot en flad liste af listings.
 * (Bruges hvis noget kun har brug for selve boligerne.)
 */
export async function fetchListingsFromEnabledSources(): Promise<PropertyListing[]> {
  const { listings } = await fetchAllListingsFromEnabledSources();
  return listings;
}
