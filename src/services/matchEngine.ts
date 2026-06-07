// Match-engine (STEP 2).
//
// Sammenligner bolig-annoncer med brugerens fulgte adresser og gemte søgninger
// og laver PropertyMatch med en score (0-100) og en kort begrundelse.
//
// Forbedringer ift. STEP 1:
//   * Robust normalisering af tekst, husnummer og postnummer (danske tegn,
//     store/små bogstaver, mellemrum, punktummer).
//   * Stabil adresse-nøgle (normalizedKey) til præcist adresse-match.
//   * Scoring + matchReason, så brugeren forstår HVORFOR noget matcher.
//   * Dedup på (listing + adresse/søgning) – samme bolig opretter ikke nyt match.
//   * Markerer matches som "Ikke længere til salg", hvis boligen ikke længere
//     findes i dagens scan.

import {
  DreamStatus,
  FollowedAddress,
  PropertyListing,
  PropertyMatch,
  PROPERTY_TYPE_LABELS,
  SavedSearch,
} from '../types';
import { dreamDisplayName } from '../utils/dreamHome';
import { generateId } from '../utils/id';
import {
  buildAddressKey,
  houseNumberDigits,
  looselyEquals,
  normalizeHouseNumber,
  normalizePostalCode,
  normalizeText,
} from '../utils/text';

// Genudstil de centrale normaliserings-hjælpere (ønsket i STEP 2-specifikationen).
export { normalizeHouseNumber, normalizePostalCode, normalizeText };

/** Bygger en fuld adresse-tekst til visning. */
function fullAddress(listing: PropertyListing): string {
  return `${listing.street} ${listing.houseNumber}, ${listing.postalCode} ${listing.city}`;
}

/** Stabil adresse-nøgle for en listing (samme logik som for fulgte adresser). */
export function createListingAddressKey(listing: PropertyListing): string {
  return buildAddressKey(listing.street, listing.houseNumber, listing.postalCode);
}

/** Adresse-nøgle for en fulgt adresse (brug gemt normalizedKey hvis den findes). */
function followedAddressKey(address: FollowedAddress): string {
  return (
    address.normalizedKey ||
    buildAddressKey(address.street, address.houseNumber, address.postalCode)
  );
}

// =============================================================================
// Scoring
// =============================================================================

/**
 * Score for adresse-match (0-100).
 *   100 = præcis nøgle-match (samme normalizedKey)
 *    95 = vejnavn + husnummer + postnummer matcher
 *     0 = ellers (også hvis kun postnr+vejnavn matcher men husnr IKKE)
 */
export function calculateAddressMatchScore(
  followedAddress: FollowedAddress,
  listing: PropertyListing,
): number {
  const addrKey = followedAddressKey(followedAddress);
  const listingKey = createListingAddressKey(listing);
  if (addrKey && listingKey && addrKey === listingKey) {
    return 100;
  }

  const sameStreet = looselyEquals(listing.street, followedAddress.street);
  const samePostal =
    normalizePostalCode(listing.postalCode) === normalizePostalCode(followedAddress.postalCode);
  const sameHouse =
    houseNumberDigits(listing.houseNumber) === houseNumberDigits(followedAddress.houseNumber) &&
    houseNumberDigits(listing.houseNumber) !== '';

  // Husnummer SKAL matche for et konkret adresse-match.
  if (sameStreet && samePostal && sameHouse) {
    return 95;
  }

  // Postnr + vejnavn matcher, men husnr matcher ikke -> IKKE et adressematch.
  return 0;
}

/**
 * "Nært" match: vejnavn + postnummer matcher, men husnummeret passer IKKE.
 * Bruges til status "muligvis til salg" på et drømmehus (ikke et sikkert match).
 */
export function addressNearMatch(
  address: FollowedAddress,
  listing: PropertyListing,
): boolean {
  const sameStreet = looselyEquals(listing.street, address.street);
  const samePostal =
    normalizePostalCode(listing.postalCode) === normalizePostalCode(address.postalCode);
  const houseDigits = houseNumberDigits(listing.houseNumber);
  const sameHouse =
    houseDigits === houseNumberDigits(address.houseNumber) && houseDigits !== '';
  return sameStreet && samePostal && !sameHouse;
}

interface SearchScore {
  score: number; // 0 = intet match, ellers 50-95
  reason: string;
}

/**
 * Score for søge-match (0 eller 50-95).
 * Alle UDFYLDTE kriterier skal passe (hard filter). Jo flere kriterier en
 * søgning angiver, jo højere bliver scoren (mere specifik = mere sikker).
 */
export function calculateSearchMatchScore(
  savedSearch: SavedSearch,
  listing: PropertyListing,
): SearchScore {
  const matchedParts: string[] = [];
  let definedCriteria = 0;

  // Område/by
  if (savedSearch.area) {
    definedCriteria++;
    const areaMatch =
      looselyEquals(listing.city, savedSearch.area) ||
      normalizePostalCode(listing.postalCode) === normalizePostalCode(savedSearch.area);
    if (!areaMatch) return { score: 0, reason: '' };
    matchedParts.push('område');
  }

  // Postnummer
  if (savedSearch.postalCode) {
    definedCriteria++;
    if (normalizePostalCode(listing.postalCode) !== normalizePostalCode(savedSearch.postalCode)) {
      return { score: 0, reason: '' };
    }
    matchedParts.push('postnummer');
  }

  // Pris (min/max tæller som ét kriterium)
  if (savedSearch.minPrice !== undefined || savedSearch.maxPrice !== undefined) {
    definedCriteria++;
    if (savedSearch.minPrice !== undefined && listing.price < savedSearch.minPrice) {
      return { score: 0, reason: '' };
    }
    if (savedSearch.maxPrice !== undefined && listing.price > savedSearch.maxPrice) {
      return { score: 0, reason: '' };
    }
    matchedParts.push('prisniveau');
  }

  // Boligareal (m2)
  if (savedSearch.minSize !== undefined || savedSearch.maxSize !== undefined) {
    definedCriteria++;
    if (savedSearch.minSize !== undefined && listing.livingArea < savedSearch.minSize) {
      return { score: 0, reason: '' };
    }
    if (savedSearch.maxSize !== undefined && listing.livingArea > savedSearch.maxSize) {
      return { score: 0, reason: '' };
    }
    matchedParts.push('boligareal');
  }

  // Boligtype
  if (savedSearch.propertyTypes.length > 0) {
    definedCriteria++;
    if (!savedSearch.propertyTypes.includes(listing.propertyType)) {
      return { score: 0, reason: '' };
    }
    matchedParts.push('boligtype');
  }

  // Byggeår (fra/til tæller som ét kriterium)
  if (savedSearch.buildYearFrom !== undefined || savedSearch.buildYearTo !== undefined) {
    definedCriteria++;
    if (savedSearch.buildYearFrom !== undefined) {
      if (listing.buildYear === undefined || listing.buildYear < savedSearch.buildYearFrom) {
        return { score: 0, reason: '' };
      }
    }
    if (savedSearch.buildYearTo !== undefined) {
      if (listing.buildYear === undefined || listing.buildYear > savedSearch.buildYearTo) {
        return { score: 0, reason: '' };
      }
    }
    matchedParts.push('byggeår');
  }

  // En søgning helt uden kriterier matcher bredt (lav, men gyldig score).
  const score = Math.min(95, 50 + definedCriteria * 8);
  const reason =
    matchedParts.length > 0
      ? `Matcher søgning: ${savedSearch.name} (${matchedParts.join(', ')})`
      : `Matcher søgning: ${savedSearch.name}`;
  return { score, reason };
}

// =============================================================================
// Match-objekter og dedup
// =============================================================================

/** Stabil dedup-nøgle: samme listing + samme adresse/søgning = samme match. */
export function buildDedupeKey(
  listing: Pick<PropertyListing, 'id' | 'sourceId' | 'url'>,
  matchedType: 'address' | 'search',
  matchedRefId: string,
): string {
  const listingKey = listing.id || listing.url || `${listing.sourceId}`;
  return `${listingKey}|${matchedType}|${matchedRefId}`;
}

function buildMatch(
  listing: PropertyListing,
  matchedType: 'address' | 'search',
  matchedRefId: string,
  matchedLabel: string,
  matchScore: number,
  matchReason: string,
  now: string,
): PropertyMatch {
  return {
    id: generateId('match'),
    listingId: listing.id,
    title: listing.title,
    address: fullAddress(listing),
    price: listing.price,
    livingArea: listing.livingArea,
    landArea: listing.landArea,
    propertyType: listing.propertyType,
    buildYear: listing.buildYear,
    sourceId: listing.sourceId,
    sourceName: listing.sourceName,
    url: listing.url,
    status: 'ny',
    foundAt: now,
    lastSeenAt: now,
    matchedType,
    matchedRefId,
    matchedLabel,
    matchScore,
    matchReason,
    dedupeKey: buildDedupeKey(listing, matchedType, matchedRefId),
  };
}

/** Dedup-nøgle for et allerede gemt match (også gamle uden dedupeKey). */
function existingMatchKey(m: PropertyMatch): string {
  return m.dedupeKey ?? `${m.listingId}|${m.matchedType}|${m.matchedRefId}`;
}

/** En registreret prisændring på et eksisterende match (STEP 5). */
export interface ScanPriceChange {
  matchId: string;
  listingId: string;
  sourceId?: string;
  oldPrice: number;
  newPrice: number;
}

export interface RunScanResult {
  /** Den opdaterede, samlede liste af matches (eksisterende + nye). */
  matches: PropertyMatch[];
  /** Kun de nye matches fundet i dette scan. */
  newMatches: PropertyMatch[];
  /** Antal eksisterende matches der blev set igen og opdateret. */
  updatedCount: number;
  /** Antal matches der blev markeret "Ikke længere til salg". */
  deactivatedCount: number;
  /** Prisændringer fundet i dette scan (STEP 5). */
  priceChanges: ScanPriceChange[];
}

/**
 * Kører et scan: sammenligner alle annoncer med aktive adresser/søgninger,
 * opretter nye matches, opdaterer kendte og markerer forsvundne som
 * "Ikke længere til salg". Opretter ALDRIG dubletter.
 */
export function runScan(
  listings: PropertyListing[],
  addresses: FollowedAddress[],
  searches: SavedSearch[],
  existingMatches: PropertyMatch[],
  scannedSourceIds?: string[],
): RunScanResult {
  const now = new Date().toISOString();

  const matches = existingMatches.map((m) => ({ ...m }));
  const byKey = new Map<string, PropertyMatch>();
  for (const m of matches) {
    byKey.set(existingMatchKey(m), m);
  }

  const newMatches: PropertyMatch[] = [];
  const priceChanges: ScanPriceChange[] = [];
  let updatedCount = 0;
  // Hvilke matches er bekræftet "set" i dette scan (så de IKKE deaktiveres).
  const seenKeys = new Set<string>();

  const register = (match: PropertyMatch) => {
    const key = match.dedupeKey ?? existingMatchKey(match);
    seenKeys.add(key);
    const existing = byKey.get(key);
    if (existing) {
      // Kendt match set igen: opdater "sidst set" og reaktivér hvis nødvendigt.
      existing.lastSeenAt = now;
      existing.matchScore = match.matchScore;
      existing.matchReason = match.matchReason;
      existing.matchedLabel = match.matchedLabel;
      // Prisændring? Gem forrige pris og registrér ændringen.
      if (existing.price !== match.price) {
        priceChanges.push({
          matchId: existing.id,
          listingId: existing.listingId,
          sourceId: existing.sourceId,
          oldPrice: existing.price,
          newPrice: match.price,
        });
        existing.previousPrice = existing.price;
        existing.priceChangedAt = now;
        existing.price = match.price;
      }
      // Set igen i dag -> det er stadig til salg ("aktiv"), ikke længere "ny".
      existing.status = 'aktiv';
      updatedCount++;
      return;
    }
    byKey.set(key, match);
    matches.push(match);
    newMatches.push(match);
  };

  const activeAddresses = addresses.filter((a) => a.active);
  const activeSearches = searches.filter((s) => s.active);

  const buildMatchWithAgent = (
    listing: PropertyListing,
    matchedType: 'address' | 'search',
    refId: string,
    label: string,
    score: number,
    reason: string,
  ): PropertyMatch => ({
    ...buildMatch(listing, matchedType, refId, label, score, reason, now),
    estateAgent: listing.estateAgent,
  });

  for (const listing of listings) {
    // 1) Adresse-match = DRØMMEHUS-match (prioriteres højest, score 95-100)
    for (const address of activeAddresses) {
      const score = calculateAddressMatchScore(address, listing);
      if (score > 0) {
        const reason =
          score >= 100
            ? 'Præcis adresse matcher dit drømmehus'
            : 'Drømmehus fundet til salg';
        const label = `Drømmehus: ${dreamDisplayName(address)}`;
        register({
          ...buildMatchWithAgent(listing, 'address', address.id, label, score, reason),
          isDreamHome: true,
          dreamHomeId: address.id,
          dreamHomeName: dreamDisplayName(address),
        });
      }
    }
    // 2) Søge-match
    for (const search of activeSearches) {
      const { score, reason } = calculateSearchMatchScore(search, listing);
      if (score > 0) {
        const label = `Søgning: ${search.name}`;
        register(buildMatchWithAgent(listing, 'search', search.id, label, score, reason));
      }
    }
  }

  // 3) Deaktivér matches der ikke blev set i dette scan.
  // STEP 3: Kun matches fra kilder der FAKTISK blev scannet kan deaktiveres.
  // Hvis en kilde er slået fra, "forsvinder" dens boliger ikke – vi har bare
  // ikke kigget. Gamle matches uden sourceId håndteres som før (fallback).
  let deactivatedCount = 0;
  const fetchedListingIds = new Set(listings.map((l) => l.id));
  const scannedSources = scannedSourceIds ? new Set(scannedSourceIds) : null;
  for (const m of matches) {
    const key = existingMatchKey(m);
    const seenNow = seenKeys.has(key);
    const listingStillFetched = fetchedListingIds.has(m.listingId);
    if (seenNow || listingStillFetched || m.status === 'ikke_til_salg') continue;

    const fromScannedSource =
      scannedSources === null // ingen info -> gammel adfærd
        ? true
        : m.sourceId
          ? scannedSources.has(m.sourceId)
          : true; // gamle matches uden sourceId: behandl som scannet
    if (fromScannedSource) {
      m.status = 'ikke_til_salg';
      deactivatedCount++;
    }
  }

  return { matches, newMatches, updatedCount, deactivatedCount, priceChanges };
}

// =============================================================================
// Drømmehus-status (STEP 4)
// =============================================================================

/** En statusopdatering for ét drømmehus efter et scan. */
export interface DreamHomeUpdate {
  id: string;
  lastCheckedAt: string;
  currentStatus: DreamStatus;
  lastMatchedAt?: string;
}

/**
 * Evaluerer hvert drømmehus mod dagens listings og afgør status:
 *   for_sale          – præcis adresse fundet til salg
 *   possibly_for_sale – nært match (vej+postnr, men husnr passer ikke)
 *   not_for_sale      – ingen match
 *   inactive          – drømmehuset er slået fra
 * Listings bør komme fra de scannede kilder (samme som runScan).
 */
export function evaluateDreamHomes(
  addresses: FollowedAddress[],
  listings: PropertyListing[],
  now: string,
): DreamHomeUpdate[] {
  return addresses.map((addr) => {
    if (!addr.active) {
      return { id: addr.id, lastCheckedAt: now, currentStatus: 'inactive' as DreamStatus };
    }
    let exact = false;
    let near = false;
    for (const listing of listings) {
      if (calculateAddressMatchScore(addr, listing) > 0) {
        exact = true;
        break;
      }
      if (addressNearMatch(addr, listing)) near = true;
    }
    if (exact) {
      return {
        id: addr.id,
        lastCheckedAt: now,
        currentStatus: 'for_sale' as DreamStatus,
        lastMatchedAt: now,
      };
    }
    return {
      id: addr.id,
      lastCheckedAt: now,
      currentStatus: (near ? 'possibly_for_sale' : 'not_for_sale') as DreamStatus,
    };
  });
}
