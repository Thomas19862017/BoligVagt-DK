// Match-service (backend, STEP 8).
//
// Samme idé som appens matchEngine: scor boliger mod drømmehuse (adresse) og
// søgninger, og byg PropertyMatch-objekter. Holdt bevidst simpelt.

import { DEV_USER_ID } from '../config/env';
import {
  DreamHome,
  PropertyListing,
  PropertyMatch,
  PropertyType,
  SavedSearch,
} from '../types';
import { generateId, nowIso } from '../utils/ids';
import {
  buildAddressKey,
  houseNumberDigits,
  looselyEquals,
  normalizePostalCode,
} from '../utils/normalize';

function listingKey(listing: PropertyListing): string {
  return buildAddressKey(listing.street, listing.houseNumber, listing.postalCode);
}

function dreamKey(home: DreamHome): string {
  return home.normalizedKey || buildAddressKey(home.street, home.houseNumber, home.postalCode);
}

/** 100 = præcis nøgle, 95 = vej+husnr+postnr, 0 = intet adressematch. */
export function calculateAddressScore(home: DreamHome, listing: PropertyListing): number {
  if (dreamKey(home) && dreamKey(home) === listingKey(listing)) return 100;
  const sameStreet = looselyEquals(home.street, listing.street);
  const samePostal =
    normalizePostalCode(home.postalCode) === normalizePostalCode(listing.postalCode);
  const sameHouse =
    houseNumberDigits(home.houseNumber) === houseNumberDigits(listing.houseNumber) &&
    houseNumberDigits(listing.houseNumber) !== '';
  return sameStreet && samePostal && sameHouse ? 95 : 0;
}

/** 0 = intet match, ellers 50-95 afhængigt af antal udfyldte kriterier. */
export function calculateSearchScore(search: SavedSearch, listing: PropertyListing): number {
  let defined = 0;
  if (search.area) {
    defined++;
    const ok =
      looselyEquals(listing.city, search.area) ||
      normalizePostalCode(listing.postalCode) === normalizePostalCode(search.area);
    if (!ok) return 0;
  }
  if (search.postalCode) {
    defined++;
    if (normalizePostalCode(listing.postalCode) !== normalizePostalCode(search.postalCode)) return 0;
  }
  if (search.minPrice !== undefined || search.maxPrice !== undefined) {
    defined++;
    if (search.minPrice !== undefined && listing.price < search.minPrice) return 0;
    if (search.maxPrice !== undefined && listing.price > search.maxPrice) return 0;
  }
  if (search.minSize !== undefined || search.maxSize !== undefined) {
    defined++;
    if (search.minSize !== undefined && listing.livingArea < search.minSize) return 0;
    if (search.maxSize !== undefined && listing.livingArea > search.maxSize) return 0;
  }
  if (search.propertyTypes.length > 0) {
    defined++;
    if (!search.propertyTypes.includes(listing.propertyType)) return 0;
  }
  if (search.buildYearFrom !== undefined || search.buildYearTo !== undefined) {
    defined++;
    if (search.buildYearFrom !== undefined) {
      if (listing.buildYear === undefined || listing.buildYear < search.buildYearFrom) return 0;
    }
    if (search.buildYearTo !== undefined) {
      if (listing.buildYear === undefined || listing.buildYear > search.buildYearTo) return 0;
    }
  }
  return Math.min(95, 50 + defined * 8);
}

function fullAddress(l: { street: string; houseNumber: string; postalCode: string; city: string }) {
  return `${l.street} ${l.houseNumber}, ${l.postalCode} ${l.city}`;
}

export function buildMatchFromListing(opts: {
  listing: PropertyListing;
  matchType: 'address' | 'search';
  refId: string;
  matchReason: string;
  score: number;
  isDreamHome: boolean;
  dreamHomeId?: string;
  savedSearchId?: string;
}): PropertyMatch {
  const now = nowIso();
  const { listing } = opts;
  return {
    id: generateId('match'),
    userId: DEV_USER_ID,
    dreamHomeId: opts.dreamHomeId,
    savedSearchId: opts.savedSearchId,
    listingId: listing.id,
    title: listing.title,
    address: fullAddress(listing),
    price: listing.price,
    livingArea: listing.livingArea,
    landArea: listing.landArea,
    propertyType: listing.propertyType,
    buildYear: listing.buildYear,
    sourceId: listing.source,
    sourceName: listing.source,
    url: listing.url,
    status: 'ny',
    matchType: opts.matchType,
    matchReason: opts.matchReason,
    score: opts.score,
    isDreamHome: opts.isDreamHome,
    foundAt: now,
    lastSeenAt: now,
    dedupeKey: `${listing.id}|${opts.matchType}|${opts.refId}`,
  };
}

/** Byg et manuelt match (fra POST /api/manual-listings). */
export function buildManualMatch(opts: {
  dreamHome?: DreamHome;
  url?: string;
  title?: string;
  address?: string;
  price?: number;
  livingArea?: number;
  landArea?: number;
  propertyType?: PropertyType;
  estateAgent?: string;
  source?: string;
  note?: string;
}): PropertyMatch {
  const now = nowIso();
  const listingId = generateId('manual');
  const home = opts.dreamHome;
  const address = home ? fullAddress(home) : (opts.address ?? '').trim();
  const title = opts.title?.trim() || (home ? home.displayName || address : address) || 'Manuel registrering';
  const refId = home?.id ?? listingId;
  return {
    id: generateId('match'),
    userId: DEV_USER_ID,
    dreamHomeId: home?.id,
    listingId,
    title,
    address,
    price: opts.price ?? 0,
    livingArea: opts.livingArea ?? 0,
    landArea: opts.landArea,
    propertyType: opts.propertyType ?? 'andet',
    sourceId: 'manual',
    sourceName: opts.source?.trim() || 'Manuel',
    url: (opts.url ?? '').trim(),
    status: 'ny',
    matchType: 'address',
    matchReason: 'Manuelt registreret som til salg',
    score: home ? 100 : 90,
    isDreamHome: !!home,
    isManual: true,
    estateAgent: opts.estateAgent?.trim() || undefined,
    note: opts.note?.trim() || undefined,
    foundAt: now,
    lastSeenAt: now,
    dedupeKey: `${listingId}|manual|${refId}`,
  };
}
