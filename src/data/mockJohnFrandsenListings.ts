// Mock-boliger der ligner annoncer fra John Frandsen.
//
// OPDIGTEDE, men realistiske danske boliger – primært i Favrskov/Randers/
// Hammel/Sall-området. Bruges af johnFrandsenSource som TEST-data.
//
// Nogle matcher konkrete adresser, nogle matcher søgninger, og nogle matcher
// ingenting (så man kan teste, at ikke alt giver match).
//
// Kilde = "John Frandsen". I prototypen er det testdata, ikke live-hentning.

import { PropertyListing } from '../types';

const SOURCE_ID = 'johnfrandsen';
const SOURCE_NAME = 'John Frandsen';

export const MOCK_JOHN_FRANDSEN_LISTINGS: PropertyListing[] = [
  {
    id: 'jf_1',
    title: 'Villa med udsigt i Hammel',
    street: 'Skanderborgvej',
    houseNumber: '14',
    postalCode: '8450',
    city: 'Hammel',
    price: 2895000,
    livingArea: 156,
    landArea: 901,
    propertyType: 'villa',
    buildYear: 1986,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_1',
    status: 'ny',
  },
  {
    id: 'jf_2',
    title: 'Nedlagt landejendom ved Sall',
    street: 'Sallvej',
    houseNumber: '27',
    postalCode: '8450',
    city: 'Hammel',
    price: 3450000,
    livingArea: 198,
    landArea: 22000,
    propertyType: 'landejendom',
    buildYear: 1949,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_2',
    status: 'ny',
  },
  {
    id: 'jf_3',
    title: 'Familievilla i Hadsten',
    street: 'Østergade',
    houseNumber: '9',
    postalCode: '8370',
    city: 'Hadsten',
    price: 2650000,
    livingArea: 142,
    landArea: 678,
    propertyType: 'villa',
    buildYear: 2003,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_3',
    status: 'ny',
  },
  {
    id: 'jf_4',
    title: 'Rækkehus tæt på Randers centrum',
    street: 'Birkevej',
    houseNumber: '7B',
    postalCode: '8900',
    city: 'Randers C',
    // Matcher samme adresse som mock_2 (Birkevej 7B, 8900) – god til at teste
    // at flere kilder kan ramme samme fulgte adresse.
    price: 1950000,
    livingArea: 101,
    landArea: 220,
    propertyType: 'raekkehus',
    buildYear: 2009,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_4',
    status: 'ny',
  },
  {
    id: 'jf_5',
    title: 'Charmerende villa i Randers SØ',
    street: 'Søndergade',
    houseNumber: '12',
    postalCode: '8960',
    city: 'Randers SØ',
    // Matcher den klassiske test-adresse Søndergade 12, 8960.
    price: 2575000,
    livingArea: 150,
    landArea: 820,
    propertyType: 'villa',
    buildYear: 1971,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_5',
    status: 'ny',
  },
  {
    id: 'jf_6',
    title: 'Lejlighed i Hinnerup',
    street: 'Samsøvej',
    houseNumber: '3, 1. tv',
    postalCode: '8382',
    city: 'Hinnerup',
    price: 1495000,
    livingArea: 72,
    propertyType: 'ejerlejlighed',
    buildYear: 1996,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_6',
    status: 'ny',
  },
  {
    id: 'jf_7',
    title: 'Stort parcelhus i Favrskov',
    street: 'Bavnehøjvej',
    houseNumber: '41',
    postalCode: '8471',
    city: 'Sabro',
    price: 3990000,
    livingArea: 221,
    landArea: 1240,
    propertyType: 'villa',
    buildYear: 2012,
    sourceId: SOURCE_ID,
    sourceName: SOURCE_NAME,
    url: 'https://example.com/johnfrandsen/jf_7',
    status: 'ny',
  },
];
