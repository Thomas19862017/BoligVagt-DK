// Mock-datakilde til prototypen.
// Returnerer de opdigtede boliger fra src/data/mockListings.ts.

import { MOCK_LISTINGS } from '../data/mockListings';
import { PropertyListing } from '../types';
import { DataSource } from './types';

export const mockSource: DataSource = {
  id: 'mock',
  name: 'Mock-kilde (testdata)',
  enabled: true,
  mode: 'mock',
  async fetchListings(): Promise<PropertyListing[]> {
    // Simulér en lille forsinkelse, så det føles som et rigtigt netværkskald.
    await new Promise((resolve) => setTimeout(resolve, 300));
    return MOCK_LISTINGS;
  },
};
