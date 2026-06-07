// Central oversætter af BBR-koder til læsbar tekst (backendbbr).
//
// Returnerer ALTID { code, label } – rå kode bevares, label er best-effort.
// Kilde: BBR's officielle kodelister (udvalg af de mest almindelige koder).

export interface CodeLabel {
  code: string;
  label?: string;
}

export function codeLabel(value: unknown, map: Record<string, string>): CodeLabel {
  if (value === undefined || value === null || value === '') return { code: '' };
  const code = String(value);
  // Ukendt kode vises som "Ukendt kode X" (rå kode bevares altid).
  return { code, label: map[code] ?? `Ukendt kode ${code}` };
}

// byg021 / enh020 – bygningens/enhedens anvendelse (udvalg)
export const ANVENDELSE: Record<string, string> = {
  '110': 'Stuehus til landbrugsejendom',
  '120': 'Fritliggende enfamiliehus (parcelhus)',
  '121': 'Sammenbygget enfamiliehus',
  '122': 'Fritliggende enfamiliehus (tæt-lav)',
  '130': 'Række-, kæde- eller dobbelthus',
  '131': 'Række-, kæde- og klyngehus',
  '132': 'Dobbelthus',
  '140': 'Etagebolig (flerfamiliehus)',
  '150': 'Kollegium',
  '160': 'Boligbygning til døgninstitution',
  '185': 'Anneks i tilknytning til helårsbolig',
  '190': 'Anden bygning til helårsbeboelse',
  '210': 'Erhverv: landbrug/industri/produktion',
  '320': 'Kontor, handel, lager (erhverv)',
  '510': 'Sommerhus',
  '520': 'Feriekoloni/lejrhytte mv.',
  '522': 'Ferielejlighed',
  '540': 'Kolonihavehus',
  '585': 'Anneks i tilknytning til fritids-/sommerhus',
  '590': 'Anden bygning til fritidsformål',
  '910': 'Garage',
  '920': 'Carport',
  '930': 'Udhus',
  '940': 'Drivhus',
  '950': 'Fritliggende overdækning',
  '960': 'Fritliggende udestue',
  '970': 'Tiloversbleven landbrugsbygning',
  '990': 'Faldefærdig/ukendt bygning',
};

// byg032 – ydervæggens materiale
export const YDERVAEG: Record<string, string> = {
  '1': 'Mursten',
  '2': 'Letbeton (letklinkerbeton)',
  '3': 'Fibercement, herunder asbest',
  '4': 'Bindingsværk',
  '5': 'Træbeklædning',
  '6': 'Betonelementer',
  '8': 'Metalplader',
  '10': 'Fibercement uden asbest',
  '11': 'Plastmaterialer',
  '12': 'Glas',
  '80': 'Andet materiale',
  '90': 'Ingen',
};

// byg033 – tagdækningsmateriale
export const TAG: Record<string, string> = {
  '1': 'Tagpap (lille hældning)',
  '2': 'Tagpap (stor hældning)',
  '3': 'Fibercement, herunder asbest',
  '4': 'Betontagsten',
  '5': 'Tegl',
  '6': 'Metalplader',
  '7': 'Stråtag',
  '10': 'Fibercement uden asbest',
  '11': 'Plastmaterialer (PVC)',
  '12': 'Glas',
  '20': 'Levende tage (grønne tage)',
  '80': 'Andet materiale',
  '90': 'Ingen',
};

// byg056 – varmeinstallation
export const VARME: Record<string, string> = {
  '1': 'Fjernvarme/blokvarme',
  '2': 'Centralvarme (ét anlæg)',
  '3': 'Ovne (kakkel-/brændeovn, pejs mv.)',
  '5': 'Varmepumpe',
  '6': 'Centralvarme med to fyringsenheder',
  '7': 'Elovne/elpaneler',
  '8': 'Gasradiator',
  '9': 'Ingen varmeinstallation',
  '99': 'Blandet',
};

export const anvendelse = (v: unknown): CodeLabel => codeLabel(v, ANVENDELSE);
export const ydervaeg = (v: unknown): CodeLabel => codeLabel(v, YDERVAEG);
export const tag = (v: unknown): CodeLabel => codeLabel(v, TAG);
export const varme = (v: unknown): CodeLabel => codeLabel(v, VARME);

/** Er anvendelseskoden en bolig/hovedbygning (ikke garage/udhus/erhverv)? */
export function isResidentialUsage(code?: string): boolean {
  if (!code) return false;
  if (/^1\d\d$/.test(code)) return true; // 100-199 = helårsbolig
  return ['510', '520', '522', '540', '585'].includes(code); // fritidsbolig
}

/** Indeholder en label-tekst "asbest"? (til neutral note i UI). */
export function mentionsAsbestos(label?: string): boolean {
  return !!label && /asbest/i.test(label);
}
