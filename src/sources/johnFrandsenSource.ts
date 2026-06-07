// John Frandsen-datakilde – kontrolleret TEST-adapter (STEP 2).
//
// Dette er en selvstændig datakilde, der i prototypen returnerer TESTDATA, som
// ligner boliger fra John Frandsen (se src/data/mockJohnFrandsenListings.ts).
// Den henter IKKE rigtige data endnu og laver INGEN scraping.
//
// Kilden kan slås til/fra via registry/settings-strukturen. Den er som
// udgangspunkt slået FRA, så STEP 1-adfærd (kun mock-kilden) bevares, indtil
// brugeren selv aktiverer den under Indstillinger.
//
// TODO (STEP 3):
//   Undersøg lovlig/stabil live-hentning via officiel API, sitemap, offentlige
//   listings, robots.txt og vilkår. Ingen aggressiv scraping og ingen omgåelse
//   af beskyttelse.

import { MOCK_JOHN_FRANDSEN_LISTINGS } from '../data/mockJohnFrandsenListings';
import { PropertyListing } from '../types';
import { DataSource } from './types';

export const johnFrandsenSource: DataSource = {
  id: 'johnfrandsen',
  name: 'John Frandsen Test (deaktiveret)',
  enabled: false, // Slået fra som standard – Boligsiden er nu primær kilde.
  mode: 'mock', // Prototype: testdata. Senere evt. "live".
  async fetchListings(): Promise<PropertyListing[]> {
    // Simulér netværksforsinkelse, så det føles som et rigtigt kald.
    await new Promise((resolve) => setTimeout(resolve, 300));
    // TODO (STEP 3): Erstat med lovlig live-hentning, hvis mode === "live".
    return MOCK_JOHN_FRANDSEN_LISTINGS;
  },
};
