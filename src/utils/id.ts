// Lille hjælper til at lave unikke id'er uden ekstra dependencies.
// Tilstrækkeligt til lokal testdata i STEP 1.

export function generateId(prefix = 'id'): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}
