// Saved search-service (backend). STEP 9: bruger repository-laget.

import { DEV_USER_ID } from '../config/env';
import { getRepository } from '../repositories/repositoryFactory';
import { CreateSavedSearchInput } from '../repositories/types';
import { SavedSearch } from '../types';

export async function listSavedSearches(): Promise<SavedSearch[]> {
  return getRepository().savedSearches.getSavedSearches(DEV_USER_ID);
}

export async function createSavedSearch(
  input: Partial<CreateSavedSearchInput>,
): Promise<{ savedSearch?: SavedSearch; error?: string }> {
  const name = (input.name ?? '').trim();
  if (!name) return { error: 'name er påkrævet.' };
  const savedSearch = await getRepository().savedSearches.createSavedSearch(DEV_USER_ID, {
    name,
    area: input.area,
    postalCode: input.postalCode,
    minPrice: input.minPrice,
    maxPrice: input.maxPrice,
    minSize: input.minSize,
    maxSize: input.maxSize,
    propertyTypes: input.propertyTypes,
    buildYearFrom: input.buildYearFrom,
    buildYearTo: input.buildYearTo,
    active: input.active,
  });
  return { savedSearch };
}

export async function updateSavedSearch(
  id: string,
  patch: Partial<SavedSearch>,
): Promise<SavedSearch | undefined> {
  return getRepository().savedSearches.updateSavedSearch(DEV_USER_ID, id, patch);
}

export async function deleteSavedSearch(id: string): Promise<boolean> {
  return getRepository().savedSearches.deleteSavedSearch(DEV_USER_ID, id);
}
