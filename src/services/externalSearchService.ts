// Ekstern søgning på Boligsiden (STEP 3 + STEP 4).
//
// Dette er en LOVLIG brugerhandling: vi åbner blot Boligsiden.dk i browseren,
// så brugeren selv kan se boliger. Det er IKKE scraping – vi henter ingen data,
// vi sender bare brugeren hen til siden.

import { Linking } from 'react-native';

import { DreamHome, SavedSearch } from '../types';

const BOLIGSIDEN_BASE = 'https://www.boligsiden.dk/tilsalg';

/**
 * Byg en Boligsiden-søge-URL ud fra en gemt søgning.
 *
 * Vi starter simpelt: bruger postnummer eller område som fritekst-parameter.
 * Loader Boligsiden ikke en præcis filtreret liste, lander brugeren blot på
 * "til salg"-siden – altid en sikker fallback (siden 404'er ikke på en ukendt
 * query-parameter).
 *
 * TODO (STEP 4): Verificér Boligsidens rigtige søge-URL-/filter-format og lav
 * en mere præcis URL-builder (fx område-/kommune-slug og filtre).
 */
export function buildBoligsidenSearchUrl(search: SavedSearch): string {
  const term = (search.postalCode || search.area || '').trim();
  if (!term) {
    // Ingen søgekriterier -> sikker fallback til den generelle til salg-side.
    return BOLIGSIDEN_BASE;
  }
  return `${BOLIGSIDEN_BASE}?q=${encodeURIComponent(term)}`;
}

/**
 * Byg en Boligsiden-URL ud fra et konkret drømmehus/adresse (STEP 4).
 *
 * Vi bruger adressen som fritekst-søgning. Kender vi ikke Boligsidens præcise
 * URL-/filter-format, lander brugeren sikkert på "til salg"-siden.
 *
 * TODO (STEP 5): Verificér Boligsidens rigtige adresse-/søge-URL og lav en mere
 * præcis link-bygger.
 */
export function buildBoligsidenAddressSearchUrl(home: DreamHome): string {
  const parts = [home.street, home.houseNumber, home.postalCode, home.city]
    .filter((p) => p && p.trim())
    .join(' ')
    .trim();
  if (!parts) return BOLIGSIDEN_BASE;
  return `${BOLIGSIDEN_BASE}?q=${encodeURIComponent(parts)}`;
}

/** Åbn en URL sikkert i browseren med fallback til Boligsidens til salg-side. */
async function openUrlSafely(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch (error) {
    console.warn('Kunne ikke åbne Boligsiden – prøver fallback:', error);
    try {
      await Linking.openURL(BOLIGSIDEN_BASE);
    } catch (fallbackError) {
      console.warn('Kunne heller ikke åbne fallback-URL:', fallbackError);
    }
  }
}

/**
 * Åbn Boligsiden i browseren for en gemt søgning.
 * Crasher aldrig – fanger fejl og falder tilbage til den generelle side.
 */
export async function openBoligsidenForSearch(search: SavedSearch): Promise<void> {
  await openUrlSafely(buildBoligsidenSearchUrl(search));
}

/** Åbn Boligsiden i browseren for et konkret drømmehus/adresse (STEP 4). */
export async function openBoligsidenForAddress(home: DreamHome): Promise<void> {
  await openUrlSafely(buildBoligsidenAddressSearchUrl(home));
}

/** Åbn Boligsiden ud fra en fritekst (fx en matches adresse). */
export async function openBoligsidenForQuery(query: string): Promise<void> {
  const term = query.trim();
  const url = term ? `${BOLIGSIDEN_BASE}?q=${encodeURIComponent(term)}` : BOLIGSIDEN_BASE;
  await openUrlSafely(url);
}
