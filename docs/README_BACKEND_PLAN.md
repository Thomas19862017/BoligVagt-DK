# BoligVagt DK – Backend-plan (fremtidig arkitektur)

> Status i dag: **lokal prototype** (Expo SDK 54, AsyncStorage, mockdata).
> Dette dokument beskriver den fremtidige rigtige arkitektur. Der er **ingen
> backend endnu** – appen virker 100% lokalt.

## Overordnet arkitektur

```
 ┌─────────────────────────┐        HTTPS / REST        ┌──────────────────────────┐
 │   App (React Native)    │  ───────────────────────▶  │     Backend (Node/TS)    │
 │  Expo SDK 54            │  ◀───────────────────────  │  REST API (el. tRPC)     │
 │                         │     matches/notifikationer │  Auth · Scheduler · Mail │
 │  Drømmehuse, søgninger, │                            │  /SMS/Push · Adaptere    │
 │  matches, notifikationer│                            └────────────┬─────────────┘
 └─────────────────────────┘                                         │
                                                                     ▼
                                                        ┌──────────────────────────┐
                                                        │  PostgreSQL / Supabase    │
                                                        └──────────────────────────┘
```

## App (klienten)

- React Native / Expo (SDK 54 i dag).
- Viser drømmehuse, søgninger, matches, notifikationer, statushistorik.
- I dag: gemmer alt lokalt via `storageService` (AsyncStorage).
- Senere: `dataRepository` skifter fra lokal til backend (`mode = "remote"/"hybrid"`),
  sender brugerens data op og modtager matches/notifikationer ned.
- UI skal **ikke** ændres væsentligt – kun datalaget (`dataRepository`).

## Backend (serveren)

- **Node.js + TypeScript**.
- **REST API** (eller tRPC-lignende, typesikker klient/server-kontrakt).
- **Auth/login** (fx Supabase Auth, e-mail magic link eller OAuth).
- **Database** (PostgreSQL/Supabase – se `DATABASE_SCHEMA.md`).
- **Scheduler / cron-job** der scanner dagligt.
- **Notifikations-service**: push (EAS), mail (Resend/SendGrid/Mailgun), SMS-udbyder.
- **Kilde-adaptere**: samme `DataSource`-idé som i appen i dag, men kørt på serveren
  og **kun** mod lovlige/tilladte datakilder (se `LEGAL_DATA_ACCESS_NOTES.md`).

## Database

- **PostgreSQL / Supabase** anbefales (managed, Row Level Security, realtime).
- Lokale data kan senere synces op (se `SYNC_STRATEGY.md`).
- Alle brugerdata får et `user_id` og RLS, så en bruger kun ser egne data.

## Scheduler (daglig scanning)

1. Kører fx 1 gang i døgnet (cron).
2. Henter boliger fra de tilladte kilde-adaptere.
3. Matcher boliger mod alle brugeres aktive drømmehuse + søgninger.
4. Opdaterer `property_matches` og `dream_homes.current_status`.
5. Skriver `dream_home_status_history` + `price_history`.
6. Sender notifikationer (push/mail/SMS) ud fra brugernes præferencer.
7. Logger et `scan_runs`-resultat.

> Vigtigt: Reel daglig scanning skal køre på **backend** – ikke i telefonen,
> som kan være slukket eller uden net.

## Hvorfor backend bliver nødvendig

Appen er i dag en god lokal prototype, men følgende kræver backend:

- **Rigtig daglig scanning** (cron, uafhængig af telefonen).
- **Rigtig push** (device push-token + afsendelse via Apple/Google – kræver
  development build/EAS).
- **Rigtig mail** (mailudbyder).
- **Rigtig SMS** (SMS-udbyder, koster penge → forbrugsstyring).
- **Login + sync** mellem flere enheder.
- **Lovlig datakildeintegration** (officiel aftale/API).

## Anbefalet rækkefølge (senere steps)

1. Opret Supabase-projekt + skema (`DATABASE_SCHEMA.md`).
2. Auth-prototype (guest → rigtig konto).
3. `dataRepository` "remote"-implementering bag samme interface.
4. Sync af lokale data ved første login (`SYNC_STRATEGY.md`).
5. Scheduler + kilde-adaptere (kun lovlige kilder).
6. Notifikations-backend (`NOTIFICATION_BACKEND_PLAN.md`) + development build.
