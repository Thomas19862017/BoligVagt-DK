# BoligVagt DK – Notifikations-backend (plan)

> Fremtidig notifikationsarkitektur. I dag er push/mail/SMS kun **placeholder** –
> appen viser lokale notifikationer/Alerts og logger alt i `notification_logs`.

## App-notifikation (push)

- Rigtig push kræver et **development build / EAS** (ikke Expo Go).
- Flow:
  1. App henter et **device push-token** (Expo Notifications) efter samtykke.
  2. Token gemmes på backend (tabel fx `device_tokens` knyttet til `user_id`).
  3. Når scheduleren finder et nyt drømmehus-match, sender backend en push til
     brugerens tokens via Apple (APNs) / Google (FCM) – typisk via Expos push-service.
- I dag: appen bruger lokal notifikation + garanteret Alert som fallback i Expo Go.

## Mail

- Kræver en **mailudbyder**: Resend, SendGrid eller Mailgun.
- Backend sender mailen (aldrig appen direkte).
- Senere: **afmeld/indstillinger** (unsubscribe-link, præferencer pr. type).
- Indhold: "Dit drømmehus er til salg", evt. daglig opsamling.

## SMS

- Kræver en **SMS-udbyder** (fx Twilio, MessageBird, en dansk udbyder).
- Backend sender **kun** hvis brugeren aktivt har slået SMS til.
- SMS **koster penge** → kræver forbrugs-/betalingsstyring senere
  (rate limits, evt. abonnement). Beskyt mod misbrug.

## Daily summary (daglig opsamling)

- Backend kan sende én samlet daglig besked i stedet for mange straks-beskeder.
- Brugeren vælger pr. kanal: **straksbesked** vs. **samlet daglig**.
- Styres af `notification_preferences.daily_summary_enabled`.

## Log

- Alle notifikationer (push/mail/SMS/system) gemmes i `notification_logs` med
  `channels` og `channel_results` (sendt/placeholder/skipped/failed).
- Appen viser allerede denne historik i Notifikationer-skærmen.

## Sammenhæng med appen i dag

| I dag (prototype)                         | Senere (backend)                        |
|-------------------------------------------|-----------------------------------------|
| Lokal notifikation + Alert-fallback       | Rigtig push via EAS + APNs/FCM          |
| Mail/SMS = placeholder (kun log)          | Rigtig mail/SMS via udbyder             |
| Manuelt "Kør testscan" i appen            | Daglig cron på backend                  |
| `notification_logs` lokalt (AsyncStorage) | `notification_logs` i database          |

## Rækkefølge

1. Development build + push-token + `device_tokens`-tabel.
2. Backend push ved nye matches.
3. Mailudbyder + skabeloner + unsubscribe.
4. SMS-udbyder + forbrugsstyring (kun hvis ønsket).
5. Daglig opsamling + brugerpræferencer.
