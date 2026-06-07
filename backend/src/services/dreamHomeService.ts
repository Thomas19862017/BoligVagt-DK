// Dream home-service (backend). STEP 9: bruger nu repository-laget i stedet for
// at kalde devStore direkte, så datalaget kan udskiftes (devstore/Supabase).

import { DEV_USER_ID } from '../config/env';
import { getRepository } from '../repositories/repositoryFactory';
import { CreateDreamHomeInput } from '../repositories/types';
import { DreamHome } from '../types';

export async function listDreamHomes(): Promise<DreamHome[]> {
  return getRepository().dreamHomes.getDreamHomes(DEV_USER_ID);
}

/** Returnerer {error} hvis påkrævede felter mangler. */
export async function createDreamHome(
  input: Partial<CreateDreamHomeInput>,
): Promise<{ dreamHome?: DreamHome; error?: string }> {
  const street = (input.street ?? '').trim();
  const houseNumber = (input.houseNumber ?? '').trim();
  const postalCode = (input.postalCode ?? '').trim();
  if (!street || !houseNumber || !postalCode) {
    return { error: 'street, houseNumber og postalCode er påkrævet.' };
  }
  const dreamHome = await getRepository().dreamHomes.createDreamHome(DEV_USER_ID, {
    street,
    houseNumber,
    postalCode,
    city: input.city,
    displayName: input.displayName,
    municipality: input.municipality,
    note: input.note,
    dreamReason: input.dreamReason,
    priority: input.priority,
    active: input.active,
  });
  return { dreamHome };
}

export async function updateDreamHome(
  id: string,
  patch: Partial<DreamHome>,
): Promise<DreamHome | undefined> {
  return getRepository().dreamHomes.updateDreamHome(DEV_USER_ID, id, patch);
}

export async function deleteDreamHome(id: string): Promise<boolean> {
  return getRepository().dreamHomes.deleteDreamHome(DEV_USER_ID, id);
}
