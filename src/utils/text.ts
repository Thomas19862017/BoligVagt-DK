// Hjælpere til at sammenligne dansk adresse-/bytekst på en robust måde.
// Bruges af match-enginen, så små forskelle (store/små bogstaver, mellemrum,
// æøå) ikke forhindrer et match.

/** Gør tekst til små bogstaver, fjerner ekstra mellemrum og normaliserer æøå. */
export function normalize(value: string | undefined | null): string {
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

/**
 * Alias for normalize() med et mere sigende navn. STEP 2 bruger denne i
 * match-enginen. Beholder normalize() for bagudkompatibilitet.
 */
export function normalizeText(value: string | undefined | null): string {
  return normalize(value);
}

/**
 * Normaliser et husnummer til kun tal + evt. bogstav i små bogstaver.
 * "12 B", "12b", "12, 2. th" -> "12b" / "12".
 */
export function normalizeHouseNumber(value: string | undefined | null): string {
  if (!value) return '';
  const match = value.toLowerCase().match(/(\d+)\s*([a-z])?/);
  if (!match) return '';
  return `${match[1]}${match[2] ?? ''}`;
}

/** Træk kun tal-husnummeret ud (uden bogstav), fx "12b" -> "12". */
export function houseNumberDigits(value: string | undefined | null): string {
  return (normalizeHouseNumber(value).match(/\d+/) ?? [''])[0];
}

/** Normaliser et postnummer til 4 cifre. */
export function normalizePostalCode(value: string | undefined | null): string {
  if (!value) return '';
  return (value.match(/\d{3,4}/) ?? [''])[0];
}

/**
 * Byg en stabil match-nøgle ud fra vejnavn + husnummer + postnummer.
 * Bruges BÅDE til fulgte adresser og til listings, så de kan sammenlignes
 * præcist. Samme fysiske adresse -> samme nøgle.
 */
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

/** Sammenligner to tekster "nogenlunde": ens efter normalisering, eller den
 *  ene indeholder den anden. Bruges fx til vejnavne. */
export function looselyEquals(
  a: string | undefined | null,
  b: string | undefined | null,
): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

/** Formatér et tal som dansk pris, fx 2.495.000 kr. */
export function formatPrice(value: number | undefined | null): string {
  if (value === undefined || value === null) return 'Ukendt pris';
  return `${value.toLocaleString('da-DK')} kr.`;
}

/** Formatér en ISO-dato som kort dansk dato. */
export function formatDate(iso: string | undefined | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('da-DK', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
