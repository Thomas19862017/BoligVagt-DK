// Start-data til dev-prototypen.
//
// Indeholder bl.a. drømmehuset "Skolevangsvej 190, 8450 Sall", så et scan
// straks giver et drømmehus-match (samme test-scenarie som i appen).

import { DEV_USER_ID } from '../config/env';
import { DreamHome, SavedSearch } from '../types';
import { buildAddressKey } from '../utils/normalize';

const NOW = '2026-06-01T08:00:00.000Z';

export function seedDreamHomes(): DreamHome[] {
  const homes: Omit<DreamHome, 'normalizedKey'>[] = [
    {
      id: 'dh_seed_sall',
      userId: DEV_USER_ID,
      displayName: 'Huset i Sall',
      street: 'Skolevangsvej',
      houseNumber: '190',
      postalCode: '8450',
      city: 'Sall',
      municipality: 'Favrskov',
      note: 'Drømmehuset på landet',
      dreamReason: 'God beliggenhed og masser af jord',
      priority: 'high',
      active: true,
      currentStatus: 'not_for_sale',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: 'dh_seed_randers',
      userId: DEV_USER_ID,
      displayName: 'Villa i Randers SØ',
      street: 'Søndergade',
      houseNumber: '12',
      postalCode: '8960',
      city: 'Randers SØ',
      municipality: 'Randers',
      priority: 'normal',
      active: true,
      currentStatus: 'not_for_sale',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];
  return homes.map((h) => ({
    ...h,
    normalizedKey: buildAddressKey(h.street, h.houseNumber, h.postalCode),
  }));
}

export function seedSavedSearches(): SavedSearch[] {
  return [
    {
      id: 'ss_seed_villa_randers',
      userId: DEV_USER_ID,
      name: 'Villa i Randers',
      area: 'Randers',
      postalCode: '',
      maxPrice: 3500000,
      propertyTypes: ['villa'],
      active: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];
}
