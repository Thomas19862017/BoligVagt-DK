// Boligsiden Mock – backend-datakilde (STEP 8).
//
// Returnerer OPDIGTEDE testboliger, der ligner Boligsiden-resultater.
// Der hentes INGEN rigtige data.
//
// VIGTIGT:
//   Live Boligsiden-integration må først laves senere via lovlig/stabil adgang
//   (officiel aftale/API eller anden tilladt metode). Ingen uautoriseret
//   scraping/crawling, ingen omgåelse af beskyttelse/rate limits.

import { DataSource, PropertyListing } from '../types';

const SOURCE_ID = 'boligsiden';
const SOURCE_NAME = 'Boligsiden Mock';
const SEEN = '2026-06-01T08:00:00.000Z';

const LISTINGS: PropertyListing[] = [
  {
    id: 'bs_skolevangsvej_190',
    source: SOURCE_ID,
    externalId: 'skolevangsvej-190-8450-sall',
    title: 'Drømmehus på landet ved Sall',
    street: 'Skolevangsvej',
    houseNumber: '190',
    postalCode: '8450',
    city: 'Sall',
    municipality: 'Favrskov',
    price: 2795000,
    livingArea: 164,
    landArea: 2480,
    propertyType: 'villa',
    buildYear: 1979,
    estateAgent: 'John Frandsen Hammel',
    url: 'https://www.boligsiden.dk/tilsalg/villa/skolevangsvej-190-8450-sall/bs_skolevangsvej_190',
    status: 'ny',
    firstSeenAt: SEEN,
    lastSeenAt: SEEN,
  },
  {
    id: 'bs_1',
    source: SOURCE_ID,
    externalId: 'soendergade-12-8960',
    title: 'Charmerende villa med stor have',
    street: 'Søndergade',
    houseNumber: '12',
    postalCode: '8960',
    city: 'Randers SØ',
    municipality: 'Randers',
    price: 2545000,
    livingArea: 148,
    landArea: 815,
    propertyType: 'villa',
    buildYear: 1972,
    estateAgent: 'home Randers',
    url: 'https://www.boligsiden.dk/tilsalg/villa/soendergade-12-8960-randers-soe/bs_1',
    status: 'ny',
    firstSeenAt: SEEN,
    lastSeenAt: SEEN,
  },
  {
    id: 'bs_2',
    source: SOURCE_ID,
    externalId: 'lindevej-18-8900',
    title: 'Muret villa med carport',
    street: 'Lindevej',
    houseNumber: '18',
    postalCode: '8900',
    city: 'Randers C',
    municipality: 'Randers',
    price: 3195000,
    livingArea: 168,
    landArea: 760,
    propertyType: 'villa',
    buildYear: 1998,
    estateAgent: 'danbolig Randers',
    url: 'https://www.boligsiden.dk/tilsalg/villa/lindevej-18-8900-randers-c/bs_2',
    status: 'ny',
    firstSeenAt: SEEN,
    lastSeenAt: SEEN,
  },
  {
    id: 'bs_3',
    source: SOURCE_ID,
    externalId: 'oestergade-9-8370',
    title: 'Familievilla i Hadsten',
    street: 'Østergade',
    houseNumber: '9',
    postalCode: '8370',
    city: 'Hadsten',
    municipality: 'Favrskov',
    price: 2650000,
    livingArea: 142,
    landArea: 678,
    propertyType: 'villa',
    buildYear: 2003,
    estateAgent: 'Nybolig Hadsten',
    url: 'https://www.boligsiden.dk/tilsalg/villa/oestergade-9-8370-hadsten/bs_3',
    status: 'ny',
    firstSeenAt: SEEN,
    lastSeenAt: SEEN,
  },
  {
    id: 'bs_4',
    source: SOURCE_ID,
    externalId: 'samsoevej-3-8382',
    title: 'Rækkehus med altan i Hinnerup',
    street: 'Samsøvej',
    houseNumber: '3',
    postalCode: '8382',
    city: 'Hinnerup',
    municipality: 'Favrskov',
    price: 1995000,
    livingArea: 104,
    landArea: 180,
    propertyType: 'raekkehus',
    buildYear: 2016,
    estateAgent: 'home Hinnerup',
    url: 'https://www.boligsiden.dk/tilsalg/raekkehus/samsoevej-3-8382-hinnerup/bs_4',
    status: 'ny',
    firstSeenAt: SEEN,
    lastSeenAt: SEEN,
  },
];

export const boligsidenMockSource: DataSource = {
  id: SOURCE_ID,
  name: SOURCE_NAME,
  enabled: true,
  mode: 'mock',
  async fetchListings(): Promise<PropertyListing[]> {
    // Lille kunstig forsinkelse, så det føles som et netværkskald.
    await new Promise((resolve) => setTimeout(resolve, 150));
    // TODO (senere): Erstat med lovlig live-hentning, hvis mode === "live".
    return LISTINGS;
  },
};
