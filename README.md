# BoligVagt DK

Dansk boligovervågnings-app (React Native + Expo + TypeScript).
Følg adresser og boligsøgninger – få besked når noget matcher.

> **STEP 1** er bygget: lokal app med mock-data, ingen backend/login/betaling endnu.
> Arkitekturen er forberedt til at tilføje rigtige datakilder, push, mail og backend senere.

## Kom i gang

```bash
npm install          # installér dependencies (kun nødvendigt første gang)
npm start            # start Expo (scan QR-koden med Expo Go på din telefon)
# eller:
npm run android      # start direkte på en tilsluttet Android-enhed/emulator
```

Test på telefon:
1. Installér **Expo Go** fra Google Play.
2. Kør `npm start`, og scan QR-koden i terminalen/browseren med Expo Go.

## Sådan tester du

1. **Følg adresse** → opret fx `Søndergade 12, 8960 Randers SØ` (matcher mock-data).
2. **Opret søgning** → fx område `Randers SØ`, type `Villa`. Eller postnummer `8900`.
3. Gå til forsiden og tryk **Kør testscan**.
4. Se resultatet under **Matches**.

## Projektstruktur

```
src/
  components/   genbrugelige UI-dele (Button, Card, Field, theme)
  config/       openai.ts (kun privat test – skal til backend senere)
  context/      AppContext – delt state + lokal storage
  data/         mockListings.ts – testboliger
  navigation/   stack-navigation
  screens/      Dashboard, adresser, søgninger, matches, indstillinger
  services/     storageService, matchEngine, notificationService
  sources/      datakilde-arkitektur (mock virker, John Frandsen er placeholder)
  types/        centrale TypeScript-typer
  utils/        små hjælpere (id, tekst)
```

## Vigtige begrænsninger i STEP 1

- Data er **mock** og gemmes kun **lokalt** på enheden.
- Ingen rigtig login, betaling, scraping, push eller mail.
- "Kør testscan" er **manuel** – daglig scanning er kun en placeholder (skal køre på backend/cron senere).
- OpenAI-nøglen må **kun** bruges til privat test og skal senere flyttes til backend.
