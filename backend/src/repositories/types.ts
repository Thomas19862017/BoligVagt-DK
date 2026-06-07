// Repository-interfaces (STEP 9).
//
// Samler dataadgang bag interfaces, så backend kan skifte mellem devstore og
// Supabase uden at routes/services ændres meget. Alle metoder er async (Promise),
// fordi en rigtig database er asynkron.

import {
  DreamHome,
  DreamPriority,
  NotificationLogItem,
  PropertyListing,
  PropertyMatch,
  PropertyType,
  SavedSearch,
  ScanHistoryItem,
} from '../types';

export type StoreType = 'devstore' | 'supabase';

export interface CreateDreamHomeInput {
  street: string;
  houseNumber: string;
  postalCode: string;
  city?: string;
  displayName?: string;
  municipality?: string;
  note?: string;
  dreamReason?: string;
  priority?: DreamPriority;
  active?: boolean;
}

export interface CreateSavedSearchInput {
  name: string;
  area?: string;
  postalCode?: string;
  minPrice?: number;
  maxPrice?: number;
  minSize?: number;
  maxSize?: number;
  propertyTypes?: PropertyType[];
  buildYearFrom?: number;
  buildYearTo?: number;
  active?: boolean;
}

export interface DreamHomesRepository {
  getDreamHomes(userId: string): Promise<DreamHome[]>;
  getDreamHomeById(userId: string, id: string): Promise<DreamHome | undefined>;
  createDreamHome(userId: string, input: CreateDreamHomeInput): Promise<DreamHome>;
  updateDreamHome(
    userId: string,
    id: string,
    patch: Partial<DreamHome>,
  ): Promise<DreamHome | undefined>;
  deleteDreamHome(userId: string, id: string): Promise<boolean>;
}

export interface SavedSearchesRepository {
  getSavedSearches(userId: string): Promise<SavedSearch[]>;
  createSavedSearch(userId: string, input: CreateSavedSearchInput): Promise<SavedSearch>;
  updateSavedSearch(
    userId: string,
    id: string,
    patch: Partial<SavedSearch>,
  ): Promise<SavedSearch | undefined>;
  deleteSavedSearch(userId: string, id: string): Promise<boolean>;
}

export interface MatchesRepository {
  getMatches(userId: string): Promise<PropertyMatch[]>;
  getMatchById(userId: string, id: string): Promise<PropertyMatch | undefined>;
  upsertMatch(userId: string, match: PropertyMatch): Promise<PropertyMatch>;
}

export interface NotificationsRepository {
  getNotifications(userId: string): Promise<NotificationLogItem[]>;
  addNotification(userId: string, notification: NotificationLogItem): Promise<NotificationLogItem>;
  markNotificationAsRead(userId: string, id: string): Promise<NotificationLogItem | undefined>;
  markAllNotificationsAsRead(userId: string): Promise<number>;
}

export interface ScanRepository {
  addScanRun(scanRun: ScanHistoryItem): Promise<void>;
  getScanHistory(): Promise<ScanHistoryItem[]>;
}

export interface ListingsRepository {
  upsertListing(listing: PropertyListing): Promise<PropertyListing>;
  getListingBySourceExternalId(
    source: string,
    externalId: string,
  ): Promise<PropertyListing | undefined>;
}

/** Samlet repository med alle del-repositories. */
export interface Repository {
  storeType: StoreType;
  dreamHomes: DreamHomesRepository;
  savedSearches: SavedSearchesRepository;
  matches: MatchesRepository;
  notifications: NotificationsRepository;
  scans: ScanRepository;
  listings: ListingsRepository;
}
