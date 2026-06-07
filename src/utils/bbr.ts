// Hjælpere til visning af BBR/offentlige ejendomsdata (STEP 11).

import { BbrBuilding, PropertyPublicData } from '../types';

/** Læsbart kilde-navn/badge. Mock vises tydeligt som prototype. */
export function bbrProviderLabel(data: PropertyPublicData): string {
  if (data.badge) return data.badge;
  return bbrIsMock(data) ? 'Prototype/mockdata' : 'BBR-data fra Datafordeler';
}

/** Er dette mockdata? (bruges til at vise tydelig prototype-markering). */
export function bbrIsMock(data: PropertyPublicData): boolean {
  return data.source === 'mock' || data.provider === 'mock';
}

/** Er dette ægte live BBR-data fra Datafordeler? */
export function bbrIsLive(data: PropertyPublicData): boolean {
  return data.source === 'datafordeler_bbr' || data.provider === 'datafordeler';
}

/**
 * Primær bolig/hovedbygning. Manuel override vinder (STEP 15), ellers category,
 * ellers størst boligareal.
 */
export function bbrPrimaryBuilding(
  data: PropertyPublicData,
  overrideId?: string,
): BbrBuilding | undefined {
  if (!data.buildings || data.buildings.length === 0) return undefined;
  if (overrideId) {
    const o = data.buildings.find((b) => b.buildingId === overrideId);
    if (o) return o;
  }
  const marked = data.buildings.find((b) => b.category === 'primary');
  if (marked) return marked;
  return [...data.buildings].sort(
    (a, b) => (b.livingArea ?? b.buildingArea ?? 0) - (a.livingArea ?? a.buildingArea ?? 0),
  )[0];
}

/** Øvrige bygninger (garage/udhus mv.) – alt undtagen den primære. */
export function bbrSecondaryBuildings(
  data: PropertyPublicData,
  overrideId?: string,
): BbrBuilding[] {
  if (!data.buildings || data.buildings.length === 0) return [];
  const primary = bbrPrimaryBuilding(data, overrideId);
  return data.buildings.filter((b) => b !== primary);
}

/** Antal øvrige bygninger. */
export function bbrSecondaryCount(data: PropertyPublicData, overrideId?: string): number {
  if (overrideId) return bbrSecondaryBuildings(data, overrideId).length;
  if (typeof data.secondaryBuildingCount === 'number') return data.secondaryBuildingCount;
  return bbrSecondaryBuildings(data).length;
}

// --- Confidence / warnings (STEP 15) ---------------------------------------

export function bbrConfidence(data: PropertyPublicData): string | undefined {
  return data.confidence ?? data.lookupTrace?.confidence;
}

export function bbrWarnings(data: PropertyPublicData): string[] {
  return data.lookupTrace?.warnings ?? data.warnings ?? [];
}

/** Lang confidence-label. */
export function bbrConfidenceLabel(c?: string): string {
  switch (c) {
    case 'high':
      return 'BBR-match: høj sikkerhed';
    case 'medium':
      return 'BBR-match: middel sikkerhed';
    case 'low':
      return 'BBR-match: lav sikkerhed – tjek manuelt';
    case 'none':
      return 'BBR-match: intet sikkert match';
    default:
      return 'BBR-match: ukendt sikkerhed';
  }
}

/** Kort confidence-label til drømmehus-kort. */
export function bbrConfidenceShort(c?: string): string {
  switch (c) {
    case 'high':
      return 'BBR høj sikkerhed';
    case 'medium':
      return 'BBR bør kontrolleres';
    case 'low':
      return 'BBR usikkert – tjek detaljer';
    case 'none':
      return 'BBR uden sikkert match';
    default:
      return '';
  }
}

/** Indeholder en materiale-tekst "asbest"? (til neutral note). */
export function mentionsAsbestos(text?: string): boolean {
  return !!text && /asbest/i.test(text);
}

/** Nævner den primære bygnings tag/ydervæg asbest? */
export function bbrHasAsbestos(data: PropertyPublicData): boolean {
  const p = bbrPrimaryBuilding(data);
  return mentionsAsbestos(p?.roofMaterial) || mentionsAsbestos(p?.outerWallMaterial);
}

/** Neutral asbest-note (kun BBR-materialetekst, ingen sundheds-/farevurdering). */
export const ASBEST_NOTE =
  'Tagmateriale angiver fibercement, herunder asbest. Tjek altid fysisk/teknisk dokumentation ved køb.';

export type BbrUiStatus = 'none' | 'live' | 'mock' | 'error';

/** Afgør UI-status for et drømmehus' ejendomsdata. */
export function bbrUiStatus(data?: PropertyPublicData, error?: string): BbrUiStatus {
  if (data) return bbrIsMock(data) ? 'mock' : 'live';
  if (error) return 'error';
  return 'none';
}

/** Antal hele dage siden en ISO-dato (null hvis ukendt). */
export function daysSince(iso?: string): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.floor((Date.now() - t) / 86400000);
}

/** Læsbar dataalder, fx "opdateret i dag" / "opdateret for 3 dage siden". */
export function bbrAgeText(iso?: string): string {
  const d = daysSince(iso);
  if (d === null) return 'ukendt alder';
  if (d <= 0) return 'opdateret i dag';
  if (d === 1) return 'opdateret i går';
  return `opdateret for ${d} dage siden`;
}

/** Er data ældre end maxDays (default 30)? */
export function bbrIsStale(iso?: string, maxDays = 30): boolean {
  const d = daysSince(iso);
  return d !== null && d > maxDays;
}

/** Primært byggeår (fra primær bygning). */
export function bbrPrimaryBuildYear(data: PropertyPublicData): number | undefined {
  return bbrPrimaryBuilding(data)?.buildYear;
}

/** Kort opsummering, fx "Villa · 148 m² · 1968". */
export function bbrShortSummary(data: PropertyPublicData, overrideId?: string): string {
  const b = bbrPrimaryBuilding(data, overrideId);
  const parts: string[] = [];
  if (b?.usageText) parts.push(b.usageText);
  if (b?.livingArea) parts.push(`${b.livingArea} m² bolig`);
  if (b?.buildYear) parts.push(`opført ${b.buildYear}`);
  return parts.join(' · ') || 'Ingen detaljer';
}

/** m² eller "–". */
export function area(v?: number): string {
  return typeof v === 'number' ? `${v} m²` : '–';
}
