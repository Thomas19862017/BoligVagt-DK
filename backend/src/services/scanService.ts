// Scan-service (backend, STEP 8).
//
// Spejler appens lokale scan-flow, men kører på backend:
//   1) hent aktive kilder
//   2) hent mock-listings
//   3) match mod dream homes (adresse) og saved searches
//   4) opret nye matches / opdater eksisterende (lastSeenAt), undgå dubletter
//   5) opdater drømmehus-status
//   6) lav notifikationer ved drømmehus-match
//   7) gem scan-historik
//   8) returnér scanResult
//
// Ingen live-scraping. Boligsiden er stadig mock.

import { devStore } from '../data/devStore';
import {
  DreamHome,
  NotificationLogItem,
  PropertyMatch,
  ScanHistoryItem,
  ScanResult,
} from '../types';
import { generateId, nowIso } from '../utils/ids';
import { logger } from '../utils/logger';
import {
  buildDreamHomeForSaleLog,
  buildScanCompletedLog,
  buildSearchMatchLog,
} from './notificationService';
import {
  buildMatchFromListing,
  calculateAddressScore,
  calculateSearchScore,
} from './matchService';
import { fetchAllListings } from './sourceRegistry';

export async function runScan(): Promise<ScanResult> {
  const now = nowIso();
  const { listings, sourcesScanned, sourceIds, errors } = await fetchAllListings();

  const existing = devStore.listMatches().map((m) => ({ ...m }));
  const byKey = new Map<string, PropertyMatch>();
  for (const m of existing) byKey.set(m.dedupeKey, m);

  const newMatches: PropertyMatch[] = [];
  let updatedCount = 0;
  const seenKeys = new Set<string>();

  const register = (match: PropertyMatch) => {
    seenKeys.add(match.dedupeKey);
    const found = byKey.get(match.dedupeKey);
    if (found) {
      found.lastSeenAt = now;
      found.price = match.price;
      found.status = 'aktiv';
      updatedCount++;
      return;
    }
    byKey.set(match.dedupeKey, match);
    existing.push(match);
    newMatches.push(match);
  };

  const dreamHomes = devStore.listDreamHomes().filter((d) => d.active);
  const searches = devStore.listSavedSearches().filter((s) => s.active);

  for (const listing of listings) {
    for (const home of dreamHomes) {
      const score = calculateAddressScore(home, listing);
      if (score > 0) {
        register(
          buildMatchFromListing({
            listing,
            matchType: 'address',
            refId: home.id,
            matchReason:
              score >= 100 ? 'Præcis adresse matcher dit drømmehus' : 'Drømmehus fundet til salg',
            score,
            isDreamHome: true,
            dreamHomeId: home.id,
          }),
        );
      }
    }
    for (const search of searches) {
      const score = calculateSearchScore(search, listing);
      if (score > 0) {
        register(
          buildMatchFromListing({
            listing,
            matchType: 'search',
            refId: search.id,
            matchReason: `Matcher søgning: ${search.name}`,
            score,
            isDreamHome: false,
            savedSearchId: search.id,
          }),
        );
      }
    }
  }

  // Deaktivér matches der ikke blev set i dette scan (fra scannede kilder).
  let deactivatedCount = 0;
  const fetchedIds = new Set(listings.map((l) => l.id));
  const scannedSources = new Set(sourceIds);
  for (const m of existing) {
    if (seenKeys.has(m.dedupeKey)) continue;
    if (fetchedIds.has(m.listingId)) continue;
    if (m.status === 'ikke_til_salg') continue;
    if (!m.sourceId || scannedSources.has(m.sourceId)) {
      m.status = 'ikke_til_salg';
      deactivatedCount++;
    }
  }

  devStore.setMatches(existing);

  // Opdater drømmehus-status ud fra dagens listings.
  const fetchedListings = listings;
  for (const home of devStore.listDreamHomes()) {
    if (!home.active) {
      devStore.updateDreamHome(home.id, { currentStatus: 'inactive', lastCheckedAt: now });
      continue;
    }
    const forSale = fetchedListings.some((l) => calculateAddressScore(home, l) > 0);
    devStore.updateDreamHome(home.id, {
      currentStatus: forSale ? 'for_sale' : 'not_for_sale',
      lastCheckedAt: now,
      lastMatchedAt: forSale ? now : home.lastMatchedAt,
    });
  }

  // Notifikationer.
  const logItems: NotificationLogItem[] = [];
  const newDreamMatches = newMatches.filter((m) => m.isDreamHome);
  const seenHomes = new Set<string>();
  for (const m of newDreamMatches) {
    if (m.dreamHomeId && seenHomes.has(m.dreamHomeId)) continue;
    if (m.dreamHomeId) seenHomes.add(m.dreamHomeId);
    const home = m.dreamHomeId ? devStore.getDreamHome(m.dreamHomeId) : undefined;
    logItems.push(
      buildDreamHomeForSaleLog({
        label: (home && (home.displayName || `${home.street} ${home.houseNumber}`)) || m.title,
        address: m.address,
        dreamHomeId: m.dreamHomeId,
        matchId: m.id,
        listingId: m.listingId,
      }),
    );
  }
  const newSearchMatches = newMatches.filter((m) => !m.isDreamHome);
  if (newSearchMatches.length > 0) {
    logItems.push(buildSearchMatchLog(newSearchMatches.length));
  }

  const summary = `Scan færdig: ${newMatches.length} nye, ${updatedCount} opdateret, ${deactivatedCount} ikke længere til salg.`;
  logItems.push(buildScanCompletedLog(summary));
  devStore.addNotifications(logItems);

  const result: ScanResult = {
    scannedAt: now,
    sourcesScanned,
    sourceIds,
    totalListingsFetched: listings.length,
    newMatchesCount: newMatches.length,
    updatedMatchesCount: updatedCount,
    deactivatedMatchesCount: deactivatedCount,
    errors,
  };

  const historyItem: ScanHistoryItem = {
    id: generateId('scan'),
    scannedAt: now,
    sourceIds,
    sourceNames: sourcesScanned,
    totalListingsFetched: listings.length,
    newMatchesCount: newMatches.length,
    updatedMatchesCount: updatedCount,
    deactivatedMatchesCount: deactivatedCount,
    errors,
  };
  devStore.addScanHistory(historyItem);

  logger.info('Scan kørt:', summary);
  return result;
}
