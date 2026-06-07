// Supabase/PostgreSQL repository (STEP 9) – DELVIST IMPLEMENTERET.
//
// Strukturen er klar, og metoderne laver rigtige Supabase-kald. MEN dette lag
// er IKKE testet mod en kørende database endnu, og nogle felter (fx pris/areal
// på et match) hører hjemme i property_listings og samles først helt i STEP 10.
//
// Backend bruger som standard devStore – denne fil tages kun i brug, hvis
// BACKEND_STORE=supabase OG Supabase er konfigureret.
//
// VIGTIGT: Bruger service role-nøglen (kun på backend). Når rigtig auth bygges,
// skal RLS-policies strammes (se supabase/migrations/001_initial_schema.sql).

import { requireSupabase } from '../db/supabaseClient';
import {
  DreamHome,
  NotificationLogItem,
  PropertyListing,
  PropertyMatch,
  SavedSearch,
  ScanHistoryItem,
} from '../types';
import { CreateDreamHomeInput, CreateSavedSearchInput, Repository } from './types';
import { buildAddressKey } from '../utils/normalize';

// --- Mapping mellem DB-rækker (snake_case) og app-typer (camelCase) ----------

function rowToDreamHome(r: any): DreamHome {
  return {
    id: r.id,
    userId: r.user_id,
    displayName: r.display_name ?? undefined,
    street: r.street_name,
    houseNumber: r.house_number,
    postalCode: r.postal_code,
    city: r.city ?? '',
    municipality: r.municipality ?? undefined,
    normalizedKey: r.normalized_key ?? undefined,
    latitude: r.latitude ?? undefined,
    longitude: r.longitude ?? undefined,
    note: r.note ?? undefined,
    dreamReason: r.dream_reason ?? undefined,
    priority: r.priority ?? 'normal',
    active: r.active ?? true,
    currentStatus: r.current_status ?? undefined,
    lastCheckedAt: r.last_checked_at ?? undefined,
    lastMatchedAt: r.last_matched_at ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function rowToSavedSearch(r: any): SavedSearch {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    area: r.area ?? '',
    postalCode: r.postal_code ?? '',
    minPrice: r.min_price ?? undefined,
    maxPrice: r.max_price ?? undefined,
    minSize: r.min_living_area ?? undefined,
    maxSize: r.max_living_area ?? undefined,
    propertyTypes: Array.isArray(r.property_type) ? r.property_type : [],
    buildYearFrom: r.build_year_from ?? undefined,
    buildYearTo: r.build_year_to ?? undefined,
    active: r.active ?? true,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function rowToNotification(r: any): NotificationLogItem {
  return {
    id: r.id,
    userId: r.user_id,
    type: r.type,
    title: r.title,
    message: r.message,
    channels: r.channels ?? { app: true, email: false, sms: false },
    channelResults: r.channel_results ?? undefined,
    relatedDreamHomeId: r.related_dream_home_id ?? undefined,
    relatedMatchId: r.related_match_id ?? undefined,
    relatedListingId: r.related_listing_id ?? undefined,
    source: r.source ?? undefined,
    read: r.read ?? false,
    createdAt: r.created_at,
  };
}

// =============================================================================
// Repository-implementering
// =============================================================================

export function createSupabaseRepository(): Repository {
  return {
    storeType: 'supabase',

    dreamHomes: {
      async getDreamHomes(userId) {
        const { data, error } = await requireSupabase()
          .from('dream_homes')
          .select('*')
          .eq('user_id', userId);
        if (error) throw new Error(error.message);
        return (data ?? []).map(rowToDreamHome);
      },
      async getDreamHomeById(userId, id) {
        const { data, error } = await requireSupabase()
          .from('dream_homes')
          .select('*')
          .eq('user_id', userId)
          .eq('id', id)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data ? rowToDreamHome(data) : undefined;
      },
      async createDreamHome(userId, input: CreateDreamHomeInput) {
        const row = {
          user_id: userId,
          display_name: input.displayName ?? null,
          street_name: input.street.trim(),
          house_number: input.houseNumber.trim(),
          postal_code: input.postalCode.trim(),
          city: input.city ?? null,
          municipality: input.municipality ?? null,
          normalized_key: buildAddressKey(input.street, input.houseNumber, input.postalCode),
          note: input.note ?? null,
          dream_reason: input.dreamReason ?? null,
          priority: input.priority ?? 'normal',
          active: input.active ?? true,
          current_status: 'not_for_sale',
        };
        const { data, error } = await requireSupabase()
          .from('dream_homes')
          .insert(row)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return rowToDreamHome(data);
      },
      async updateDreamHome(userId, id, patch) {
        const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (patch.displayName !== undefined) row.display_name = patch.displayName;
        if (patch.street !== undefined) row.street_name = patch.street;
        if (patch.houseNumber !== undefined) row.house_number = patch.houseNumber;
        if (patch.postalCode !== undefined) row.postal_code = patch.postalCode;
        if (patch.city !== undefined) row.city = patch.city;
        if (patch.note !== undefined) row.note = patch.note;
        if (patch.priority !== undefined) row.priority = patch.priority;
        if (patch.active !== undefined) row.active = patch.active;
        if (patch.currentStatus !== undefined) row.current_status = patch.currentStatus;
        if (patch.lastCheckedAt !== undefined) row.last_checked_at = patch.lastCheckedAt;
        if (patch.lastMatchedAt !== undefined) row.last_matched_at = patch.lastMatchedAt;
        const { data, error } = await requireSupabase()
          .from('dream_homes')
          .update(row)
          .eq('user_id', userId)
          .eq('id', id)
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data ? rowToDreamHome(data) : undefined;
      },
      async deleteDreamHome(userId, id) {
        const { error, count } = await requireSupabase()
          .from('dream_homes')
          .delete({ count: 'exact' })
          .eq('user_id', userId)
          .eq('id', id);
        if (error) throw new Error(error.message);
        return (count ?? 0) > 0;
      },
    },

    savedSearches: {
      async getSavedSearches(userId) {
        const { data, error } = await requireSupabase()
          .from('saved_searches')
          .select('*')
          .eq('user_id', userId);
        if (error) throw new Error(error.message);
        return (data ?? []).map(rowToSavedSearch);
      },
      async createSavedSearch(userId, input: CreateSavedSearchInput) {
        const row = {
          user_id: userId,
          name: input.name.trim(),
          area: input.area ?? null,
          postal_code: input.postalCode ?? null,
          min_price: input.minPrice ?? null,
          max_price: input.maxPrice ?? null,
          min_living_area: input.minSize ?? null,
          max_living_area: input.maxSize ?? null,
          property_type: input.propertyTypes ?? [],
          build_year_from: input.buildYearFrom ?? null,
          build_year_to: input.buildYearTo ?? null,
          active: input.active ?? true,
        };
        const { data, error } = await requireSupabase()
          .from('saved_searches')
          .insert(row)
          .select('*')
          .single();
        if (error) throw new Error(error.message);
        return rowToSavedSearch(data);
      },
      async updateSavedSearch(userId, id, patch) {
        const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (patch.name !== undefined) row.name = patch.name;
        if (patch.area !== undefined) row.area = patch.area;
        if (patch.active !== undefined) row.active = patch.active;
        const { data, error } = await requireSupabase()
          .from('saved_searches')
          .update(row)
          .eq('user_id', userId)
          .eq('id', id)
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data ? rowToSavedSearch(data) : undefined;
      },
      async deleteSavedSearch(userId, id) {
        const { error, count } = await requireSupabase()
          .from('saved_searches')
          .delete({ count: 'exact' })
          .eq('user_id', userId)
          .eq('id', id);
        if (error) throw new Error(error.message);
        return (count ?? 0) > 0;
      },
    },

    matches: {
      // TODO (STEP 10): Saml match + listing-felter (join property_listings).
      async getMatches(userId) {
        const { data, error } = await requireSupabase()
          .from('property_matches')
          .select('*')
          .eq('user_id', userId);
        if (error) throw new Error(error.message);
        return (data ?? []) as unknown as PropertyMatch[];
      },
      async getMatchById(userId, id) {
        const { data, error } = await requireSupabase()
          .from('property_matches')
          .select('*')
          .eq('user_id', userId)
          .eq('id', id)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return (data ?? undefined) as unknown as PropertyMatch | undefined;
      },
      async upsertMatch(userId, match: PropertyMatch) {
        const row = {
          user_id: userId,
          dream_home_id: match.dreamHomeId ?? null,
          saved_search_id: match.savedSearchId ?? null,
          listing_id: match.listingId,
          match_type: match.matchType,
          match_reason: match.matchReason,
          score: match.score,
          status: match.status,
          is_dream_home: match.isDreamHome,
          first_seen_at: match.foundAt,
          last_seen_at: match.lastSeenAt,
        };
        const { error } = await requireSupabase().from('property_matches').insert(row);
        if (error) throw new Error(error.message);
        return match;
      },
    },

    notifications: {
      async getNotifications(userId) {
        const { data, error } = await requireSupabase()
          .from('notification_logs')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });
        if (error) throw new Error(error.message);
        return (data ?? []).map(rowToNotification);
      },
      async addNotification(userId, notification: NotificationLogItem) {
        const row = {
          user_id: userId,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          channels: notification.channels,
          channel_results: notification.channelResults ?? null,
          related_dream_home_id: notification.relatedDreamHomeId ?? null,
          related_match_id: notification.relatedMatchId ?? null,
          related_listing_id: notification.relatedListingId ?? null,
          read: notification.read,
        };
        const { error } = await requireSupabase().from('notification_logs').insert(row);
        if (error) throw new Error(error.message);
        return notification;
      },
      async markNotificationAsRead(userId, id) {
        const { data, error } = await requireSupabase()
          .from('notification_logs')
          .update({ read: true })
          .eq('user_id', userId)
          .eq('id', id)
          .select('*')
          .maybeSingle();
        if (error) throw new Error(error.message);
        return data ? rowToNotification(data) : undefined;
      },
      async markAllNotificationsAsRead(userId) {
        const { error, count } = await requireSupabase()
          .from('notification_logs')
          .update({ read: true }, { count: 'exact' })
          .eq('user_id', userId)
          .eq('read', false);
        if (error) throw new Error(error.message);
        return count ?? 0;
      },
    },

    scans: {
      async addScanRun(scanRun: ScanHistoryItem) {
        const row = {
          started_at: scanRun.scannedAt,
          finished_at: scanRun.scannedAt,
          status: scanRun.errors.length > 0 ? 'partial' : 'ok',
          source_ids: scanRun.sourceIds,
          total_listings_fetched: scanRun.totalListingsFetched,
          new_matches_count: scanRun.newMatchesCount,
          updated_matches_count: scanRun.updatedMatchesCount,
          deactivated_matches_count: scanRun.deactivatedMatchesCount,
          errors: scanRun.errors,
        };
        const { error } = await requireSupabase().from('scan_runs').insert(row);
        if (error) throw new Error(error.message);
      },
      async getScanHistory() {
        const { data, error } = await requireSupabase()
          .from('scan_runs')
          .select('*')
          .order('started_at', { ascending: false })
          .limit(20);
        if (error) throw new Error(error.message);
        return (data ?? []).map(
          (r: any): ScanHistoryItem => ({
            id: r.id,
            scannedAt: r.started_at,
            sourceIds: r.source_ids ?? [],
            sourceNames: r.source_ids ?? [],
            totalListingsFetched: r.total_listings_fetched ?? 0,
            newMatchesCount: r.new_matches_count ?? 0,
            updatedMatchesCount: r.updated_matches_count ?? 0,
            deactivatedMatchesCount: r.deactivated_matches_count ?? 0,
            errors: r.errors ?? [],
          }),
        );
      },
    },

    listings: {
      async upsertListing(listing: PropertyListing) {
        const row = {
          source: listing.source,
          external_id: listing.externalId ?? null,
          title: listing.title,
          street_name: listing.street,
          house_number: listing.houseNumber,
          postal_code: listing.postalCode,
          city: listing.city,
          municipality: listing.municipality ?? null,
          price: listing.price,
          living_area: listing.livingArea,
          plot_area: listing.landArea ?? null,
          property_type: listing.propertyType,
          build_year: listing.buildYear ?? null,
          estate_agent: listing.estateAgent ?? null,
          url: listing.url,
          status: listing.status,
        };
        const { error } = await requireSupabase()
          .from('property_listings')
          .upsert(row, { onConflict: 'source,external_id' });
        if (error) throw new Error(error.message);
        return listing;
      },
      async getListingBySourceExternalId(source, externalId) {
        const { data, error } = await requireSupabase()
          .from('property_listings')
          .select('*')
          .eq('source', source)
          .eq('external_id', externalId)
          .maybeSingle();
        if (error) throw new Error(error.message);
        return (data ?? undefined) as unknown as PropertyListing | undefined;
      },
    },
  };
}
