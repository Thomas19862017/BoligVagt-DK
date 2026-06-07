// API-klient til backend-prototypen (STEP 8 + STEP 10).
//
// VIGTIGT: Appen afhænger IKKE af backenden. Kald sker kun, hvis BACKEND_ENABLED
// er true i src/config/backend.ts. Hvis backend er slået fra eller fejler,
// returneres et venligt resultat (ok:false), så appen kan falde tilbage.

import {
  BACKEND_TIMEOUT_MS,
  getBackendBaseUrl,
  getBackendEnabled,
} from '../config/backendRuntime';
import { BbrLookupResponse, BbrLookupTrace, PropertyPublicData } from '../types';

export interface BackendResult<T = unknown> {
  ok: boolean;
  message: string;
  data?: T;
}

async function request<T>(
  path: string,
  options?: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown },
): Promise<BackendResult<T>> {
  if (!getBackendEnabled()) {
    return { ok: false, message: 'Backend er ikke aktiveret i appen endnu.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BACKEND_TIMEOUT_MS);
  try {
    const res = await fetch(`${getBackendBaseUrl()}${path}`, {
      method: options?.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => undefined)) as T | undefined;
    if (!res.ok) {
      const message =
        (data as any)?.message ?? `Backend svarede med status ${res.status}`;
      return { ok: false, message, data };
    }
    return { ok: true, message: 'OK', data };
  } catch (error) {
    console.warn('Backend-kald fejlede:', error);
    return {
      ok: false,
      message:
        'Kunne ikke nå backend. Tjek at den kører, og at BACKEND_BASE_URL er PC\'ens IP (ikke localhost) på en fysisk telefon.',
    };
  } finally {
    clearTimeout(timer);
  }
}

// --- Sundhed / placeholders -------------------------------------------------

export interface BackendHealth {
  ok: boolean;
  service: string;
  version: string;
  store?: string;
  databaseConfigured?: boolean;
  addressLookupConfigured?: boolean;
  bbrEnabled?: boolean;
  bbrConfigured?: boolean;
  bbrUseMock?: boolean;
  bbrLiveEnabled?: boolean;
  bbrMode?: 'live' | 'mock' | 'disabled';
  bbrProxyConfigured?: boolean;
  bbrBackendUrl?: string;
  bbrBackendReachable?: boolean;
  bbrProvider?: string;
}

export function healthCheck(): Promise<BackendResult<BackendHealth>> {
  return request('/health');
}

export function getDreamHomesPlaceholder(): Promise<BackendResult<unknown[]>> {
  return request('/api/dream-homes');
}

export function runManualScanPlaceholder(): Promise<BackendResult<unknown>> {
  return request('/api/scan/manual-run', { method: 'POST' });
}

// --- Adresseopslag (STEP 10) ------------------------------------------------

export interface BackendAddressSuggestion {
  id: string;
  label: string;
  streetName: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  supplementaryCity?: string;
  latitude?: number;
  longitude?: number;
  confidence?: 'high' | 'medium' | 'low' | 'none';
  source?: 'autocomplete' | 'datavask' | 'fallback' | 'reverse';
}

export interface BackendNormalizedAddress {
  id: string;
  label: string;
  streetName: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  municipality?: string;
  latitude?: number;
  longitude?: number;
  normalizedKey: string;
}

export interface BackendAddressValidation {
  valid: boolean;
  confidence: 'high' | 'medium' | 'low' | 'none';
  normalizedAddress?: BackendNormalizedAddress;
  suggestions?: BackendAddressSuggestion[];
  message?: string;
}

export function searchAddressSuggestionsBackend(
  query: string,
): Promise<BackendResult<BackendAddressSuggestion[]>> {
  return request(`/api/address/suggestions?q=${encodeURIComponent(query)}`);
}

/** Test at backendens adresseopslag svarer (bruges af Settings-knappen). */
export function testBackendAddressLookup(): Promise<BackendResult<BackendAddressSuggestion[]>> {
  return searchAddressSuggestionsBackend('Skolevangsvej 7');
}

// --- Reverse geocoding ("Find nær mig", STEP 14) ---------------------------

export interface BackendReverseSuggestion extends BackendAddressSuggestion {
  distanceMeters: number;
  normalizedKey?: string;
}

export interface BackendReverseResult {
  center: { latitude: number; longitude: number };
  radiusMeters: number;
  totalCount?: number;
  returnedCount?: number;
  suggestions: BackendReverseSuggestion[];
}

/** Find nærliggende officielle adresser ud fra GPS-position via backend. */
export function reverseGeocodeNearby(
  latitude: number,
  longitude: number,
  radiusMeters = 50,
): Promise<BackendResult<BackendReverseResult>> {
  const q = `lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}&radius=${encodeURIComponent(radiusMeters)}`;
  return request(`/api/address/reverse?${q}`);
}

export function getAddressDetailsBackend(
  addressId: string,
): Promise<BackendResult<BackendNormalizedAddress>> {
  return request(`/api/address/details/${encodeURIComponent(addressId)}`);
}

/** Validér en adresse via backend. Accepterer fritekst (query) og/eller felter. */
export function validateAddressBackend(address: {
  query?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
}): Promise<BackendResult<BackendAddressValidation>> {
  return request('/api/address/validate', { method: 'POST', body: address });
}

// --- BBR / offentlige ejendomsdata (STEP 11) -------------------------------

export interface BbrLookupInput {
  dreamHomeId?: string;
  officialAddressId?: string;
  husnummerId?: string;
  streetName?: string;
  houseNumber?: string;
  postalCode?: string;
  city?: string;
  municipality?: string;
}

/** Slå offentlige ejendomsdata (BBR) op for en adresse via backend. */
export function bbrLookupByAddressBackend(
  input: BbrLookupInput,
): Promise<BackendResult<BbrLookupResponse>> {
  return request('/api/bbr/lookup-by-address', { method: 'POST', body: input });
}

/** Test BBR-opslaget (bruges af Settings-knappen). Skolevangsvej 7 som default. */
export function testBbrLookup(
  input?: BbrLookupInput,
): Promise<BackendResult<BbrLookupResponse>> {
  return bbrLookupByAddressBackend(
    input ?? {
      streetName: 'Skolevangsvej',
      houseNumber: '7',
      postalCode: '8450',
      city: 'Hammel',
    },
  );
}

// --- BBR-diagnose (STEP 15) -------------------------------------------------

export interface BbrDiagnoseResponse {
  status: string;
  message?: string;
  confidence?: 'high' | 'medium' | 'low' | 'none';
  warnings?: string[];
  lookupTrace?: BbrLookupTrace;
  data?: PropertyPublicData;
}

/** Diagnose et BBR-opslag (returnerer lookupTrace + confidence + warnings). */
export function diagnoseBbrByAddress(
  input: BbrLookupInput,
): Promise<BackendResult<BbrDiagnoseResponse>> {
  return request('/api/bbr/diagnose-by-address', { method: 'POST', body: input });
}

/** Test BBR-diagnose (Skolevangsvej 7 som default). */
export function testBbrDiagnose(
  input?: BbrLookupInput,
): Promise<BackendResult<BbrDiagnoseResponse>> {
  return diagnoseBbrByAddress(
    input ?? { streetName: 'Skolevangsvej', houseNumber: '7', postalCode: '8450', city: 'Hammel' },
  );
}
