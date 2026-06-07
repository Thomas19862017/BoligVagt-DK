// Hjælpere til drømmehuse (FollowedAddress).
//
// Gamle adresser fra tidligere steps har ikke STEP 4-felterne. Disse hjælpere
// giver fornuftige standardværdier ved visning, så appen ALDRIG crasher på
// manglende felter.

import {
  DREAM_STATUS_LABELS,
  DreamHome,
  DreamNotificationChannels,
  DreamPriority,
  DreamStatus,
} from '../types';

/** Standard-notifikationskanaler: kun app slået til. */
export const DEFAULT_DREAM_CHANNELS: DreamNotificationChannels = {
  app: true,
  email: false,
  sms: false,
};

/** Visningsnavn: kælenavn hvis sat, ellers vej + husnr. */
export function dreamDisplayName(home: DreamHome): string {
  if (home.displayName && home.displayName.trim()) return home.displayName.trim();
  return `${home.street} ${home.houseNumber}`.trim();
}

/** Fuld adresse-tekst. */
export function dreamAddressLine(home: DreamHome): string {
  return `${home.street} ${home.houseNumber}, ${home.postalCode} ${home.city}`.trim();
}

/** Prioritet med fallback til "normal". */
export function dreamPriority(home: DreamHome): DreamPriority {
  return home.priority ?? 'normal';
}

/** Notifikationskanaler med fallback (kun app). */
export function dreamChannels(home: DreamHome): DreamNotificationChannels {
  return { ...DEFAULT_DREAM_CHANNELS, ...(home.notificationChannels ?? {}) };
}

/** Aktuel status med fallback: inaktiv hvis ikke aktiv, ellers "ikke til salg". */
export function dreamStatus(home: DreamHome): DreamStatus {
  if (home.currentStatus) return home.currentStatus;
  return home.active ? 'not_for_sale' : 'inactive';
}

/** Pæn dansk status-label. */
export function dreamStatusLabel(home: DreamHome): string {
  return DREAM_STATUS_LABELS[dreamStatus(home)];
}

/** Kort tekst over aktive kanaler, fx "App, Mail". */
export function dreamChannelsLabel(home: DreamHome): string {
  const c = dreamChannels(home);
  const parts: string[] = [];
  if (c.app) parts.push('App');
  if (c.email) parts.push('Mail');
  if (c.sms) parts.push('SMS');
  return parts.length > 0 ? parts.join(', ') : 'Ingen';
}

/** Er drømmehusets adresse verificeret mod officielle data? (STEP 10) */
export function isAddressVerified(home: DreamHome): boolean {
  return home.addressVerified === true;
}

/** Kort label for adressestatus, fx "Adresse verificeret (high)". */
export function addressVerificationLabel(home: DreamHome): string {
  if (!isAddressVerified(home)) return 'Manuel adresse';
  const conf = home.addressValidationConfidence;
  return conf ? `Adresse verificeret (${conf})` : 'Adresse verificeret';
}
