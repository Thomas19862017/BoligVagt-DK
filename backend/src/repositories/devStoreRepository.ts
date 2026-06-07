// Repository der bruger den lokale in-memory devStore (STEP 9).
//
// Dette er backendens DEFAULT datalag. Det wrapper devStore i async-metoder, så
// det matcher Repository-interfacet (og dermed Supabase-versionen).

import { devStore } from '../data/devStore';
import {
  DreamHome,
  NotificationLogItem,
  PropertyListing,
  PropertyMatch,
  SavedSearch,
  ScanHistoryItem,
} from '../types';
import { generateId, nowIso } from '../utils/ids';
import { buildAddressKey } from '../utils/normalize';
import {
  CreateDreamHomeInput,
  CreateSavedSearchInput,
  Repository,
} from './types';

export const devStoreRepository: Repository = {
  storeType: 'devstore',

  dreamHomes: {
    async getDreamHomes(userId) {
      return devStore.listDreamHomes().filter((d) => d.userId === userId);
    },
    async getDreamHomeById(userId, id) {
      const found = devStore.getDreamHome(id);
      return found && found.userId === userId ? found : undefined;
    },
    async createDreamHome(userId, input: CreateDreamHomeInput) {
      const now = nowIso();
      const home: DreamHome = {
        id: generateId('dh'),
        userId,
        displayName: input.displayName?.trim() || undefined,
        street: input.street.trim(),
        houseNumber: input.houseNumber.trim(),
        postalCode: input.postalCode.trim(),
        city: (input.city ?? '').trim(),
        municipality: input.municipality?.trim() || undefined,
        normalizedKey: buildAddressKey(input.street, input.houseNumber, input.postalCode),
        note: input.note?.trim() || undefined,
        dreamReason: input.dreamReason?.trim() || undefined,
        priority: input.priority ?? 'normal',
        active: input.active ?? true,
        currentStatus: 'not_for_sale',
        createdAt: now,
        updatedAt: now,
      };
      return devStore.addDreamHome(home);
    },
    async updateDreamHome(userId, id, patch) {
      const existing = devStore.getDreamHome(id);
      if (!existing || existing.userId !== userId) return undefined;
      const next: Partial<DreamHome> = { ...patch, updatedAt: nowIso() };
      if (patch.street || patch.houseNumber || patch.postalCode) {
        next.normalizedKey = buildAddressKey(
          patch.street ?? existing.street,
          patch.houseNumber ?? existing.houseNumber,
          patch.postalCode ?? existing.postalCode,
        );
      }
      return devStore.updateDreamHome(id, next);
    },
    async deleteDreamHome(userId, id) {
      const existing = devStore.getDreamHome(id);
      if (!existing || existing.userId !== userId) return false;
      return devStore.removeDreamHome(id);
    },
  },

  savedSearches: {
    async getSavedSearches(userId) {
      return devStore.listSavedSearches().filter((s) => s.userId === userId);
    },
    async createSavedSearch(userId, input: CreateSavedSearchInput) {
      const now = nowIso();
      const search: SavedSearch = {
        id: generateId('ss'),
        userId,
        name: input.name.trim(),
        area: (input.area ?? '').trim(),
        postalCode: (input.postalCode ?? '').trim(),
        minPrice: input.minPrice,
        maxPrice: input.maxPrice,
        minSize: input.minSize,
        maxSize: input.maxSize,
        propertyTypes: Array.isArray(input.propertyTypes) ? input.propertyTypes : [],
        buildYearFrom: input.buildYearFrom,
        buildYearTo: input.buildYearTo,
        active: input.active ?? true,
        createdAt: now,
        updatedAt: now,
      };
      return devStore.addSavedSearch(search);
    },
    async updateSavedSearch(userId, id, patch) {
      const existing = devStore.getSavedSearch(id);
      if (!existing || existing.userId !== userId) return undefined;
      return devStore.updateSavedSearch(id, { ...patch, updatedAt: nowIso() });
    },
    async deleteSavedSearch(userId, id) {
      const existing = devStore.getSavedSearch(id);
      if (!existing || existing.userId !== userId) return false;
      return devStore.removeSavedSearch(id);
    },
  },

  matches: {
    async getMatches(userId) {
      return devStore.listMatches().filter((m) => m.userId === userId);
    },
    async getMatchById(userId, id) {
      const found = devStore.getMatch(id);
      return found && found.userId === userId ? found : undefined;
    },
    async upsertMatch(_userId, match: PropertyMatch) {
      return devStore.addMatch(match);
    },
  },

  notifications: {
    async getNotifications(userId) {
      return devStore.listNotifications().filter((n) => n.userId === userId);
    },
    async addNotification(_userId, notification: NotificationLogItem) {
      devStore.addNotifications([notification]);
      return notification;
    },
    async markNotificationAsRead(_userId, id) {
      return devStore.markNotificationRead(id);
    },
    async markAllNotificationsAsRead(_userId) {
      return devStore.markAllNotificationsRead();
    },
  },

  scans: {
    async addScanRun(scanRun: ScanHistoryItem) {
      devStore.addScanHistory(scanRun);
    },
    async getScanHistory() {
      return devStore.listScanHistory();
    },
  },

  listings: {
    async upsertListing(listing: PropertyListing) {
      return devStore.upsertListing(listing);
    },
    async getListingBySourceExternalId(source, externalId) {
      return devStore.getListingBySourceExternalId(source, externalId);
    },
  },
};
