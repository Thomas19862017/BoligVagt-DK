// Boligsiden-datakilde – PRIMÆR test-adapter (STEP 3 + STEP 5).
//
// Boligsiden.dk samler boliger fra mange mæglere og er derfor den mest
// relevante hovedkilde for en dansk boligovervågnings-app. Det er en
// struktureret TEST-adapter: fetchListings() returnerer mock-data, der ligner
// Boligsiden-resultater (se src/data/mockBoligsidenListings.ts).
//
// STEP 5: Kilden kan returnere forskellige testdata afhængigt af et valgt
// "scan-scenarie", så prototypen kan demonstreres (drømmehus til salg,
// prisændring, ingen matches, kildefejl osv.).
//
// VIGTIGT – LOVLIGHED:
//   Boligsiden live-data må kun implementeres via lovlig/stabil adgang, fx
//   officiel aftale/API eller anden tilladt metode. Ingen uautoriseret
//   scraping/crawling.
//
// TODO (senere): Undersøg lovlig adgang til Boligsiden-data. Live-fetch må kun
//   laves via tilladt metode. Ingen uautoriseret scraping/crawling, ingen
//   omgåelse af robots/rate limits.

import {
  DREAM_TEST_LISTING_ID,
  MOCK_BOLIGSIDEN_LISTINGS,
  NO_MATCH_BOLIGSIDEN_LISTINGS,
} from '../data/mockBoligsidenListings';
import { PropertyListing, ScanScenario } from '../types';
import { DataSource } from './types';

// Aktuelt scan-scenarie. Sættes af appen (fra settings) før et scan.
let activeScenario: ScanScenario = 'normal';

/** Vælg hvilket scan-scenarie Boligsiden-kilden skal simulere. */
export function setBoligsidenScenario(scenario: ScanScenario): void {
  activeScenario = scenario;
}

/** Returnér de mock-listings der passer til et givet scenarie. */
export function getBoligsidenListingsForScenario(scenario: ScanScenario): PropertyListing[] {
  switch (scenario) {
    case 'dream_home_removed':
      // Drømmehuset (Skolevangsvej 190) er "forsvundet" fra dagens listings.
      return MOCK_BOLIGSIDEN_LISTINGS.filter((l) => l.id !== DREAM_TEST_LISTING_ID);
    case 'price_change':
      // Samme boliger, men drømmehuset har fået en ny (lavere) pris.
      return MOCK_BOLIGSIDEN_LISTINGS.map((l) =>
        l.id === DREAM_TEST_LISTING_ID ? { ...l, price: l.price - 150000 } : l,
      );
    case 'no_matches':
      // Boliger der ikke matcher de typiske test-drømmehuse/søgninger.
      return NO_MATCH_BOLIGSIDEN_LISTINGS;
    case 'source_error':
      // Simulér en venlig kildefejl (håndteres uden crash i registry).
      throw new Error('Simuleret kildefejl: Boligsiden kunne ikke hentes.');
    case 'dream_home_for_sale':
    case 'normal':
    default:
      // Normal mockdata (indeholder Skolevangsvej 190 = drømmehus til salg).
      return MOCK_BOLIGSIDEN_LISTINGS;
  }
}

export const boligsidenSource: DataSource = {
  id: 'boligsiden',
  name: 'Boligsiden',
  enabled: true, // Primær kilde – aktiv som standard.
  mode: 'mock', // Prototype: testdata. Live kræver lovlig adgang (se ovenfor).
  async fetchListings(): Promise<PropertyListing[]> {
    // Simulér netværksforsinkelse, så det føles som et rigtigt kald.
    await new Promise((resolve) => setTimeout(resolve, 300));
    // TODO (senere): Erstat med lovlig live-hentning, hvis mode === "live".
    return getBoligsidenListingsForScenario(activeScenario);
  },
};
