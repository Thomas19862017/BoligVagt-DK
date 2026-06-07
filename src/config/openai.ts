// =============================================================================
// OpenAI-konfiguration
// =============================================================================
//
// ⚠️ KUN TIL PRIVAT TEST ⚠️
//
// I STEP 1 må API-nøglen sættes direkte her, så du hurtigt kan teste lokalt.
//
// VIGTIGT – LÆS DETTE:
//   * Læg ALDRIG en rigtig API-nøgle i en app, der udgives til andre.
//   * En nøgle i app-koden kan trækkes ud af enhver, der har appen.
//   * Senere SKAL nøglen flyttes til en backend/server, så appen kun kalder
//     din egen server, og serveren kalder OpenAI med nøglen.
//
// TODO (senere step): Flyt al OpenAI-kommunikation til backend.
//   App  ->  din backend  ->  OpenAI API
//
// Appen skal kunne fungere helt uden en nøgle i STEP 1.
// AI-funktioner er kun forberedt som struktur og er IKKE appens hovedfunktion.
// =============================================================================

/**
 * Privat test-nøgle. Lad den stå tom for at køre appen uden AI.
 * Sæt den evt. midlertidigt her ELLER (bedre) via Indstillinger i appen.
 */
export const OPENAI_API_KEY_FALLBACK = '';

/** Standard-model vi vil bruge, når AI-delen senere aktiveres. */
export const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';

/**
 * Hjælper der afgør, om vi overhovedet har en nøgle at arbejde med.
 * Brug denne i stedet for at tjekke nøglen direkte rundt om i appen.
 */
export function hasOpenAiKey(key: string | undefined | null): boolean {
  return typeof key === 'string' && key.trim().length > 0;
}

/**
 * Placeholder for fremtidig AI-funktion.
 * I et senere step kan denne fx bruges til at lave et kort dansk resumé af en
 * bolig-annonce eller vurdere, hvor godt en bolig matcher en søgning.
 *
 * I STEP 1 gør den INTET rigtigt – den returnerer blot en tekst, så strukturen
 * er på plads. Når AI aktiveres, skal selve kaldet ske via backend (se ovenfor).
 */
export async function summarizeListingPlaceholder(
  _listingText: string,
  apiKey: string,
): Promise<string> {
  if (!hasOpenAiKey(apiKey)) {
    return 'AI er ikke aktiveret (ingen API-nøgle). Dette er kun en placeholder.';
  }
  // TODO: Kald din egen backend her i et senere step i stedet for OpenAI direkte.
  return 'AI-resumé kommer i et senere step.';
}
