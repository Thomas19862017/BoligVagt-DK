// Tekst-/adressenormalisering (samme idé som appens src/utils/text.ts).
// Holdes bevidst tæt på appens logik, så matches bliver konsistente.

export function normalizeText(value: string | undefined | null): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .replace(/[.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeHouseNumber(value: string | undefined | null): string {
  if (!value) return '';
  const match = value.toLowerCase().match(/(\d+)\s*([a-z])?/);
  if (!match) return '';
  return `${match[1]}${match[2] ?? ''}`;
}

export function houseNumberDigits(value: string | undefined | null): string {
  return (normalizeHouseNumber(value).match(/\d+/) ?? [''])[0];
}

export function normalizePostalCode(value: string | undefined | null): string {
  if (!value) return '';
  return (value.match(/\d{3,4}/) ?? [''])[0];
}

export function buildAddressKey(
  street: string | undefined | null,
  houseNumber: string | undefined | null,
  postalCode: string | undefined | null,
): string {
  const s = normalizeText(street).replace(/\s+/g, '');
  const h = normalizeHouseNumber(houseNumber);
  const p = normalizePostalCode(postalCode);
  return `${s}|${h}|${p}`;
}

export function looselyEquals(
  a: string | undefined | null,
  b: string | undefined | null,
): boolean {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}
