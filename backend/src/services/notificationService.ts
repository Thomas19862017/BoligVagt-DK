// Notifikations-service (backend, STEP 8).
//
// Backend sender INTET rigtigt endnu (ingen push/mail/SMS). Vi bygger blot
// log-poster, som gemmes i devStore og kan hentes via /api/notifications.
//
// TODO (senere): rigtig push (EAS), mail (Resend/SendGrid/Mailgun) og SMS-udbyder
// sendes herfra. Se docs/NOTIFICATION_BACKEND_PLAN.md.

import { DEV_USER_ID } from '../config/env';
import { NotificationLogItem, NotificationType } from '../types';
import { generateId, nowIso } from '../utils/ids';

function makeLog(
  input: Omit<NotificationLogItem, 'id' | 'createdAt' | 'read' | 'userId'> & { read?: boolean },
): NotificationLogItem {
  const { read, ...rest } = input;
  return {
    id: generateId('notif'),
    userId: DEV_USER_ID,
    createdAt: nowIso(),
    read: read ?? false,
    ...rest,
  };
}

export function buildDreamHomeForSaleLog(opts: {
  label: string;
  address: string;
  dreamHomeId?: string;
  matchId?: string;
  listingId?: string;
  manual?: boolean;
}): NotificationLogItem {
  return makeLog({
    type: 'dream_home_for_sale',
    title: opts.manual ? 'Drømmehus registreret som til salg' : 'Dit drømmehus er til salg',
    message: `${opts.label} (${opts.address}) er ${opts.manual ? 'registreret' : 'fundet'} som bolig til salg.`,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'placeholder', email: 'skipped', sms: 'skipped' },
    relatedDreamHomeId: opts.dreamHomeId,
    relatedMatchId: opts.matchId,
    relatedListingId: opts.listingId,
    source: opts.manual ? 'Manuel' : 'Boligsiden',
  });
}

export function buildSearchMatchLog(count: number): NotificationLogItem {
  return makeLog({
    type: 'search_match',
    title: 'Nye match fra søgninger',
    message: `Der blev fundet ${count} nye boliger, der matcher dine søgninger.`,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'placeholder' },
  });
}

export function buildScanCompletedLog(summary: string): NotificationLogItem {
  return makeLog({
    type: 'scan_completed',
    title: 'Scan gennemført',
    message: summary,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
    read: true,
  });
}

export function buildSystemLog(title: string, message: string): NotificationLogItem {
  return makeLog({
    type: 'system' as NotificationType,
    title,
    message,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
  });
}
