// Register over backend-datakilder (STEP 8).

import { boligsidenMockSource } from '../sources/boligsidenMockSource';
import { DataSource, PropertyListing } from '../types';
import { logger } from '../utils/logger';

export const ALL_SOURCES: DataSource[] = [
  boligsidenMockSource,
  // TODO (senere): rigtige kilder via lovlig/stabil adgang.
];

export function getEnabledSources(): DataSource[] {
  return ALL_SOURCES.filter((s) => s.enabled);
}

export interface FetchAllResult {
  listings: PropertyListing[];
  sourcesScanned: string[];
  sourceIds: string[];
  errors: string[];
}

export async function fetchAllListings(): Promise<FetchAllResult> {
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
        logger.warn(message, error);
        errors.push(message);
      }
    }),
  );

  return { listings, sourcesScanned, sourceIds, errors };
}
