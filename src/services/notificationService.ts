// Notifikations-service (STEP 3).
//
// STEP 3 cleanup: `expo-notifications` importeres IKKE længere globalt ved
// app-start. I stedet bruges en LAZY (dynamisk) import, der først kører, når
// brugeren faktisk har aktiveret notifikationer og et scan finder nye matches.
// Det fjerner den røde Expo Go-advarsel under normal brug.
//
// VIGTIGT:
//   * Rigtige system-/push-notifikationer kræver senere development build/EAS
//     og en backend. I Expo Go bruges Alert-fallback.
//   * Push er slået FRA som standard – modulet røres slet ikke, før brugeren
//     selv tænder notifikationer.
//   * Appen må ALDRIG crashe, hvis expo-notifications ikke understøttes –
//     alt er pakket i try/catch med Alert-fallback.

import { Alert, Platform } from 'react-native';

import {
  DreamNotificationChannels,
  NotificationChannelResult,
  NotificationLogItem,
  PropertyMatch,
  ScanResult,
} from '../types';
import { generateId } from '../utils/id';
import { formatPrice } from '../utils/text';

// Cache af det dynamisk importerede modul, så vi kun loader det én gang.
type NotificationsModule = typeof import('expo-notifications');
let cachedModule: NotificationsModule | null = null;
let handlerConfigured = false;

/**
 * Loader expo-notifications dynamisk (lazy). Returnerer null, hvis modulet
 * ikke kan loades (fx ikke understøttet) – så falder vi tilbage til Alert.
 */
async function loadNotifications(): Promise<NotificationsModule | null> {
  try {
    if (!cachedModule) {
      cachedModule = await import('expo-notifications');
    }
    if (!handlerConfigured && cachedModule) {
      cachedModule.setNotificationHandler({
        handleNotification: async () =>
          ({
            shouldShowAlert: true,
            shouldPlaySound: false,
            shouldSetBadge: false,
            // Nyere expo-notifications bruger disse to felter:
            shouldShowBanner: true,
            shouldShowList: true,
          }) as any,
      });
      handlerConfigured = true;
    }
    return cachedModule;
  } catch (error) {
    console.warn('expo-notifications kunne ikke loades – bruger Alert:', error);
    return null;
  }
}

/**
 * Beder om tilladelse til notifikationer. Returnerer true hvis givet.
 * Crasher ALDRIG – returnerer blot false ved fejl/ikke-understøttet.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
  const Notifications = await loadNotifications();
  if (!Notifications) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (current.canAskAgain === false) return false;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.granted;
  } catch (error) {
    console.warn('Kunne ikke hente notifikations-tilladelse:', error);
    return false;
  }
}

/** Byg den korte besked-tekst om nye matches. */
function newMatchesBody(newMatches: PropertyMatch[]): string {
  if (newMatches.length === 1) {
    return `Der blev fundet 1 ny bolig: ${newMatches[0].title}`;
  }
  return `Der blev fundet ${newMatches.length} nye boliger, der matcher dine ønsker.`;
}

/** Sammenfat et scan-resultat til én linje. */
export function buildScanSummary(result: ScanResult): string {
  return (
    `Scan færdig: ${result.newMatchesCount} nye matches, ` +
    `${result.updatedMatchesCount} opdateret, ` +
    `${result.deactivatedMatchesCount} ikke længere til salg.`
  );
}

/**
 * Forsøg at vise en LOKAL notifikation om nye matches.
 * Hvis det ikke kan lade sig gøre (Expo Go-begrænsning, manglende modul m.m.),
 * falder vi tilbage til en Alert.
 */
export async function notifyNewMatches(newMatches: PropertyMatch[]): Promise<void> {
  if (newMatches.length === 0) return;
  const title = 'BoligVagt DK: Nye matches';
  const body = newMatchesBody(newMatches);

  const Notifications = await loadNotifications();
  if (!Notifications) {
    fallbackToAlertIfNotificationsUnavailable(newMatches);
    return;
  }

  try {
    // Android kræver en notifikationskanal for at vise notifikationer.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('matches', {
        name: 'Bolig-matches',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body },
      trigger: null, // vis med det samme
    });
  } catch (error) {
    console.warn('Lokal notifikation kunne ikke vises – bruger Alert:', error);
    fallbackToAlertIfNotificationsUnavailable(newMatches);
  }
}

/** Fallback når lokale notifikationer ikke er tilgængelige. */
export function fallbackToAlertIfNotificationsUnavailable(
  newMatches: PropertyMatch[],
): void {
  Alert.alert('BoligVagt DK: Nye matches', newMatchesBody(newMatches));
}

/**
 * Vis en in-app opsummering af scannet (bruges når der ikke vises en
 * system-notifikation, fx når notifikationer er slået fra). Bruger kun Alert –
 * rører IKKE expo-notifications.
 */
export function notifyScanCompleted(result: ScanResult): void {
  Alert.alert('Testscan', buildScanSummary(result));
}

// =============================================================================
// Drømmehus-notifikation (STEP 4) – appens kernefunktion
// =============================================================================

/** Info om et drømmehus der er kommet til salg. */
export interface DreamHomeAlert {
  label: string; // Visningsnavn eller adresse
  address: string; // Fuld adresse
  channels?: DreamNotificationChannels;
  email?: string;
  phone?: string;
  dreamHomeId?: string;
  listingId?: string;
  matchId?: string;
}

/** Kort tekst over valgte kanaler + status, fx "App: sendt, Mail: placeholder". */
export function getNotificationChannelSummary(
  channels: { app: boolean; email: boolean; sms: boolean },
  results?: NotificationLogItem['channelResults'],
): string {
  const parts: string[] = [];
  if (channels.app) parts.push(`App${results?.app ? `: ${results.app}` : ''}`);
  if (channels.email) parts.push(`Mail${results?.email ? `: ${results.email}` : ''}`);
  if (channels.sms) parts.push(`SMS${results?.sms ? `: ${results.sms}` : ''}`);
  return parts.length > 0 ? parts.join(', ') : 'Ingen kanaler';
}

/** Byg en log-post (fylder id, dato og read ud automatisk). */
function makeLogItem(
  input: Omit<NotificationLogItem, 'id' | 'createdAt' | 'read'> & { read?: boolean },
): NotificationLogItem {
  const { read, ...rest } = input;
  return {
    id: generateId('notif'),
    createdAt: new Date().toISOString(),
    read: read ?? false,
    ...rest,
  };
}

/**
 * Notificér brugeren om at et eller flere DRØMMEHUSE er kommet til salg, og
 * returnér de log-poster der skal gemmes i notifikationshistorikken.
 *
 * I prototypen:
 *   * App: lokal notifikation (best effort) + en garanteret Alert -> "sent"/"placeholder".
 *   * Mail/SMS: sendes IKKE rigtigt -> "placeholder".
 *
 * Rigtig mail kræver senere backend og mailudbyder.
 * Rigtig SMS kræver senere backend og SMS-udbyder.
 * Rigtig push kræver senere development build/EAS og backend.
 * Crasher aldrig.
 */
export async function notifyDreamHomeForSale(
  alerts: DreamHomeAlert[],
): Promise<NotificationLogItem[]> {
  if (alerts.length === 0) return [];

  const title = 'Dit drømmehus er til salg';
  const body =
    alerts.length === 1
      ? `${alerts[0].label} er nu fundet som bolig til salg.`
      : `${alerts.length} af dine drømmehuse er nu fundet til salg.`;

  // Mail/SMS – INGEN rigtig afsendelse i prototypen (kun placeholder-log).
  // TODO: Mail kræver senere backend + mailudbyder; SMS kræver backend + SMS-udbyder.
  for (const a of alerts) {
    if (a.channels?.email) {
      console.log(
        `[placeholder] Ville sende MAIL om "${a.label}" til ${a.email || '(ingen mail angivet)'}`,
      );
    }
    if (a.channels?.sms) {
      console.log(
        `[placeholder] Ville sende SMS om "${a.label}" til ${a.phone || '(intet nummer angivet)'}`,
      );
    }
  }

  // App-notifikation: forsøg lokal notifikation (best effort).
  let localNotifWorked = false;
  const appWanted = alerts.some((a) => a.channels?.app !== false);
  if (appWanted) {
    const Notifications = await loadNotifications();
    if (Notifications) {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('dreamhomes', {
            name: 'Drømmehuse',
            importance: Notifications.AndroidImportance.HIGH,
          });
        }
        await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
        localNotifWorked = true;
      } catch (error) {
        console.warn('Drømmehus-notifikation kunne ikke vises som lokal notifikation:', error);
      }
    }
  }

  // Garanteret synlig besked (vigtig kernefunktion – virker også i Expo Go).
  Alert.alert(title, body);

  // Byg én log-post pr. drømmehus med kanalresultater.
  return alerts.map((a) => {
    const channels = a.channels ?? { app: true, email: false, sms: false };
    const channelResults: NotificationLogItem['channelResults'] = {
      app: channels.app ? (localNotifWorked ? 'sent' : 'placeholder') : 'skipped',
      email: channels.email ? 'placeholder' : 'skipped',
      sms: channels.sms ? 'placeholder' : 'skipped',
    };
    return makeLogItem({
      type: 'dream_home_for_sale',
      title,
      message: `${a.label} (${a.address}) er nu fundet som bolig til salg.`,
      channels,
      channelResults,
      relatedDreamHomeId: a.dreamHomeId,
      relatedMatchId: a.matchId,
      relatedListingId: a.listingId,
      source: 'Boligsiden',
    });
  });
}

/**
 * Notificér om at et drømmehus er MANUELT registreret som til salg (STEP 6).
 * Adskiller sig i tekst fra den automatiske "Dit drømmehus er til salg".
 * Mail/SMS er stadig placeholder. Crasher aldrig.
 */
export async function notifyDreamHomeRegistered(
  alert: DreamHomeAlert,
): Promise<NotificationLogItem> {
  const title = 'Drømmehus registreret som til salg';
  const body = `${alert.label} (${alert.address}) er registreret som til salg.`;
  const channels = alert.channels ?? { app: true, email: false, sms: false };

  if (channels.email) {
    console.log(`[placeholder] Ville sende MAIL om manuel registrering af "${alert.label}".`);
  }
  if (channels.sms) {
    console.log(`[placeholder] Ville sende SMS om manuel registrering af "${alert.label}".`);
  }

  let localNotifWorked = false;
  if (channels.app !== false) {
    const Notifications = await loadNotifications();
    if (Notifications) {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('dreamhomes', {
            name: 'Drømmehuse',
            importance: Notifications.AndroidImportance.HIGH,
          });
        }
        await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
        localNotifWorked = true;
      } catch (error) {
        console.warn('Manuel drømmehus-notifikation kunne ikke vises lokalt:', error);
      }
    }
  }

  Alert.alert(title, body);

  return makeLogItem({
    type: 'dream_home_for_sale',
    title,
    message: body,
    channels,
    channelResults: {
      app: channels.app ? (localNotifWorked ? 'sent' : 'placeholder') : 'skipped',
      email: channels.email ? 'placeholder' : 'skipped',
      sms: channels.sms ? 'placeholder' : 'skipped',
    },
    relatedDreamHomeId: alert.dreamHomeId,
    relatedMatchId: alert.matchId,
    relatedListingId: alert.listingId,
    source: 'Manuel',
  });
}

/** Byg en log-post for en manuel annonce-import (uden relateret drømmehus). */
export function buildManualMatchLogItem(opts: {
  title: string;
  message: string;
  matchId?: string;
  listingId?: string;
  source?: string;
}): NotificationLogItem {
  return makeLogItem({
    type: 'search_match',
    title: opts.title,
    message: opts.message,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
    relatedMatchId: opts.matchId,
    relatedListingId: opts.listingId,
    source: opts.source,
  });
}

/** Byg en "scan gennemført"-log-post (markeres som læst – ren info). */
export function buildScanCompletedLogItem(result: ScanResult): NotificationLogItem {
  return makeLogItem({
    type: 'scan_completed',
    title: 'Scan gennemført',
    message: buildScanSummary(result),
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
    read: true,
  });
}

/** Byg en log-post om en prisændring. */
export function buildPriceChangeLogItem(input: {
  oldPrice: number;
  newPrice: number;
  matchId?: string;
  listingId?: string;
  source?: string;
  label?: string;
}): NotificationLogItem {
  return makeLogItem({
    type: 'system',
    title: 'Pris ændret',
    message: `${input.label ? input.label + ': ' : ''}Pris ændret fra ${formatPrice(
      input.oldPrice,
    )} til ${formatPrice(input.newPrice)}.`,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
    relatedMatchId: input.matchId,
    relatedListingId: input.listingId,
    source: input.source,
  });
}

/** Byg en system-log-post (fx kildefejl). */
export function buildSystemLogItem(title: string, message: string): NotificationLogItem {
  return makeLogItem({
    type: 'system',
    title,
    message,
    channels: { app: true, email: false, sms: false },
    channelResults: { app: 'sent' },
  });
}

// =============================================================================
// Placeholders til fremtiden (uændret hensigt fra STEP 1)
// =============================================================================

/**
 * Reel daglig scanning bør køre på en BACKEND med et cron-job – ikke i
 * telefonen, som kan være slukket/uden net. Gør intet rigtigt endnu.
 */
export function scheduleDailyScanPlaceholder(): void {
  console.log('[placeholder] Daglig scanning vil senere køre på backend (cron).');
}

/** Daglig mail-opsamling kræver senere backend + mailservice. */
export function sendDailyEmailPlaceholder(): void {
  console.log('[placeholder] Daglig mail kræver senere backend + mailservice.');
}
