// Lokal udviklings-store (STEP 8).
//
// Holder al data IN-MEMORY. Data nulstilles, når serveren genstartes.
//
// Dette devStore ERSTATTES senere af PostgreSQL/Supabase (se
// docs/DATABASE_SCHEMA.md). Resten af backenden kalder kun funktionerne her,
// så selve datalaget kan udskiftes uden at ændre routes/services.

import {
  DreamHome,
  NotificationLogItem,
  PropertyListing,
  PropertyMatch,
  SavedSearch,
  ScanHistoryItem,
} from '../types';
import { seedDreamHomes, seedSavedSearches } from './seedData';

interface DevDb {
  dreamHomes: DreamHome[];
  savedSearches: SavedSearch[];
  matches: PropertyMatch[];
  notifications: NotificationLogItem[];
  scanHistory: ScanHistoryItem[];
  listings: PropertyListing[];
}

const db: DevDb = {
  dreamHomes: seedDreamHomes(),
  savedSearches: seedSavedSearches(),
  matches: [],
  notifications: [],
  scanHistory: [],
  listings: [],
};

const SCAN_HISTORY_LIMIT = 20;
const NOTIFICATION_LIMIT = 200;

export const devStore = {
  // --- Dream homes ---
  listDreamHomes: (): DreamHome[] => db.dreamHomes,
  getDreamHome: (id: string): DreamHome | undefined => db.dreamHomes.find((d) => d.id === id),
  addDreamHome: (item: DreamHome): DreamHome => {
    db.dreamHomes.push(item);
    return item;
  },
  updateDreamHome: (id: string, patch: Partial<DreamHome>): DreamHome | undefined => {
    const idx = db.dreamHomes.findIndex((d) => d.id === id);
    if (idx === -1) return undefined;
    db.dreamHomes[idx] = { ...db.dreamHomes[idx], ...patch };
    return db.dreamHomes[idx];
  },
  removeDreamHome: (id: string): boolean => {
    const before = db.dreamHomes.length;
    db.dreamHomes = db.dreamHomes.filter((d) => d.id !== id);
    return db.dreamHomes.length < before;
  },

  // --- Saved searches ---
  listSavedSearches: (): SavedSearch[] => db.savedSearches,
  getSavedSearch: (id: string): SavedSearch | undefined =>
    db.savedSearches.find((s) => s.id === id),
  addSavedSearch: (item: SavedSearch): SavedSearch => {
    db.savedSearches.push(item);
    return item;
  },
  updateSavedSearch: (id: string, patch: Partial<SavedSearch>): SavedSearch | undefined => {
    const idx = db.savedSearches.findIndex((s) => s.id === id);
    if (idx === -1) return undefined;
    db.savedSearches[idx] = { ...db.savedSearches[idx], ...patch };
    return db.savedSearches[idx];
  },
  removeSavedSearch: (id: string): boolean => {
    const before = db.savedSearches.length;
    db.savedSearches = db.savedSearches.filter((s) => s.id !== id);
    return db.savedSearches.length < before;
  },

  // --- Matches ---
  listMatches: (): PropertyMatch[] => db.matches,
  getMatch: (id: string): PropertyMatch | undefined => db.matches.find((m) => m.id === id),
  setMatches: (next: PropertyMatch[]): void => {
    db.matches = next;
  },
  addMatch: (item: PropertyMatch): PropertyMatch => {
    db.matches.unshift(item);
    return item;
  },

  // --- Notifications ---
  listNotifications: (): NotificationLogItem[] => db.notifications,
  addNotifications: (items: NotificationLogItem[]): NotificationLogItem[] => {
    db.notifications = [...items, ...db.notifications].slice(0, NOTIFICATION_LIMIT);
    return db.notifications;
  },
  markNotificationRead: (id: string): NotificationLogItem | undefined => {
    const idx = db.notifications.findIndex((n) => n.id === id);
    if (idx === -1) return undefined;
    db.notifications[idx] = { ...db.notifications[idx], read: true };
    return db.notifications[idx];
  },
  markAllNotificationsRead: (): number => {
    let count = 0;
    db.notifications = db.notifications.map((n) => {
      if (!n.read) count++;
      return { ...n, read: true };
    });
    return count;
  },

  // --- Scan history ---
  listScanHistory: (): ScanHistoryItem[] => db.scanHistory,
  addScanHistory: (item: ScanHistoryItem): void => {
    db.scanHistory = [item, ...db.scanHistory].slice(0, SCAN_HISTORY_LIMIT);
  },

  // --- Listings (STEP 9: til ListingsRepository) ---
  listListings: (): PropertyListing[] => db.listings,
  getListingBySourceExternalId: (
    source: string,
    externalId: string,
  ): PropertyListing | undefined =>
    db.listings.find((l) => l.source === source && l.externalId === externalId),
  upsertListing: (item: PropertyListing): PropertyListing => {
    const idx = db.listings.findIndex(
      (l) =>
        l.id === item.id ||
        (!!item.externalId && l.source === item.source && l.externalId === item.externalId),
    );
    if (idx === -1) {
      db.listings.push(item);
    } else {
      db.listings[idx] = { ...db.listings[idx], ...item };
    }
    return item;
  },
};
