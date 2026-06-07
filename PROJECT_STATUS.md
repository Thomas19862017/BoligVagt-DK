# PROJECT_STATUS – BoligVagt DK (handoff)

> Sidst opdateret: **STEP 18** – Android APK-forberedelse (privat preview).
> SDK 54 bevaret, ingen funktioner fjernet, ingen sammenlægning af backends.

## APK-forberedelse (STEP 18)
- `app.json`: tilføjet `android.package = dk.boligvagt.app` + `versionCode = 1`,
  slug → `boligvagt-dk`, og `expo-build-properties`-plugin med
  `android.usesCleartextTraffic: true` (så standalone APK må tale HTTP med lokal
  backend). Lokationstilladelser + expo-location-plugin bevaret.
- Ny `eas.json` med profiler: **development** (dev-client, apk), **preview**
  (internal, apk – bruges nu), **production** (app-bundle).
- Standard-backend ændret til **http://192.168.0.33:3001** og **backend slået TIL**
  som default (`src/config/backend.ts` + `DEFAULT_SETTINGS`), så en frisk APK når
  PC'ens backend uden ekstra opsætning. Kan stadig ændres runtime i Indstillinger.
- Ny `docs/APK_BUILD_GUIDE.md` (dansk): build, install på Pixel, backend-opsætning,
  typiske fejl. Byg med: `eas build -p android --profile preview`.
- APK indeholder IKKE backend; backend (3001) + backendbbr (3002) skal køre på PC
  på samme wifi. `expo-build-properties ~1.0.10` installeret.

## Navigation (bundmenu)
- **Hjem** = DashboardScreen (overblik + hurtigknapper: Find nær mig, Tilføj
  drømmehus, Opdater ejendomsdata, Kør testscan + notifikationer).
- **Drømmehuse** = FollowedAddressesScreen (liste, søg/filter, BBR-overblik,
  "Flere handlinger", åbner BbrDetails/AddressForm/ManualListing/FindNearMe).
- **Find** = FindHubScreen (ny): Find hus nær mig → FindNearMe; Søg adresse →
  AddressForm; Opret boligsøgning → SavedSearches.
- **Matches** = MatchesScreen (mock/testscan, filtre, badges).
- **Menu** = MenuScreen (ny): Indstillinger, Notifikationer, Backup/import,
  Boligsøgninger, Manuel annonce-import, Backend/BBR-status (via Indstillinger).
- Root-stack ovenpå tabs: AddressForm, SearchForm, SavedSearches, Settings,
  Notifications, ManualListing, Backup, BbrDetails, FindNearMe.
- Dependency tilføjet: `@react-navigation/bottom-tabs ~7.16`.

## Navigation (bundmenu)
- **Hjem** = DashboardScreen (overblik + hurtigknapper: Find nær mig, Tilføj
  drømmehus, Opdater ejendomsdata, Kør testscan + notifikationer).
- **Drømmehuse** = FollowedAddressesScreen (liste, søg/filter, BBR-overblik,
  "Flere handlinger", åbner BbrDetails/AddressForm/ManualListing/FindNearMe).
- **Find** = FindHubScreen (ny): Find hus nær mig → FindNearMe; Søg adresse →
  AddressForm; Opret boligsøgning → SavedSearches.
- **Matches** = MatchesScreen (mock/testscan, filtre, badges).
- **Menu** = MenuScreen (ny): Indstillinger, Notifikationer, Backup/import,
  Boligsøgninger, Manuel annonce-import, Backend/BBR-status (via Indstillinger).
- Root-stack ovenpå tabs: AddressForm, SearchForm, SavedSearches, Settings,
  Notifications, ManualListing, Backup, BbrDetails, FindNearMe.
- Dependency tilføjet: `@react-navigation/bottom-tabs ~7.16`.

## 0. Arkitektur lige nu (to backends)

- **App (Expo SDK 54)** → **hovedbackend `3001`** → **backendbbr `3002`** → **Datafordeler BBRPublic**.
- Adresseopslag (DAWA) via 3001. BBR live-data via 3001→3002. Telefonen taler kun med 3001.
- Boligsiden er stadig **mock** – ingen live salgsannoncer/scraping.
- Se `docs/DEV_START_GUIDE.md` for at starte begge backends + app.

### Eksempel (live, Skolevangsvej 7, Sall, 8450 Hammel)
Primær bolig: parcelhus, 86 m² bolig, 101 m² bebygget, opført 1963, Mursten,
Fibercement (herunder asbest), Varmepumpe. Øvrig bygning: Garage 27 m². Enhed:
86 m² / 4 værelser. Grundareal: 791 m² (DAWA jordstykke). source: `datafordeler_bbr`.

## 1. Kort projektresume

- **Appnavn:** BoligVagt DK
- **Kerneidé:** Brugeren kan gemme mange **drømmehuse/adresser** og få besked,
  hvis et drømmehus kommer til salg.
- **Status:** Expo/React Native-app på **Expo SDK 54** + separat **backend** i
  `backend/` (Node.js/TypeScript/Express).

## 2. Hvad appen kan lige nu

- Drømmehuse (gem/redigér/slet, prioritet, kælenavn, note, status)
- Almindelige søgninger
- Matches (med dedup, status, score, prisændring)
- Mock Boligsiden-kilde (ingen live-annoncer)
- Manuel registrering som "til salg"
- Manuel annonce-import (URL + felter, ingen auto-parsing)
- Notifikationshistorik
- Statushistorik (pr. drømmehus)
- Prishistorik
- Scan-scenarier (testværktøjer)
- Backup eksport/import/merge (JSON)
- Backend-/sync-placeholder i Settings
- Adressevalidering mod DAWA/officielle adressedata (live offentlige data)
- **BBR/offentlige ejendomsdata pr. drømmehus (STEP 11)**: "Ejendomsdata"-afsnit
  + detaljeskærm; mock-data i prototypen, live-ready via Datafordeleren; gemmes
  lokalt pr. drømmehus

## 3. Backend-status

- Node.js/TypeScript/Express i `backend/` (port 3001)
- **devStore (in-memory) som default**; nulstilles ved genstart
- Supabase/PostgreSQL **forberedt** (`supabase/migrations/`, optional)
- **Repository-lag** delvist implementeret (dream homes + saved searches kører
  via repository; resten bruger devStore direkte)
- `/health` virker (viser store, databaseConfigured, addressLookupConfigured,
  bbrEnabled, bbrConfigured)
- **Adresse-endpoints findes:** `/api/address/suggestions`, `/api/address/details/:id`,
  `/api/address/validate`
- **BBR/ejendomsdata (STEP 11)**: `POST /api/bbr/lookup-by-address` med mock- og
  live-ready-mode (`BBR_USE_MOCK`, default true). `/health` viser `bbrEnabled`,
  `bbrConfigured`, `bbrUseMock`, `bbrProvider`. Credentials KUN i `backend/.env`.
- **Backend kan kontakte DAWA fra PC** (verificeret live mod
  `https://api.dataforsyningen.dk`)

## 4. Hvad der virker

- Appen starter i Expo Go på **SDK 54**
- Backend starter på `http://localhost:3001`
- Backend `/health` virker
- Backend kan lave DAWA-opslag fra PC (fx "Skolevangsvej 7" →
  "Skolevangsvej 7, Sall, 8450 Hammel")
- Mock-scan virker (finder drømmehus-matches)
- Drømmehus-flow virker med mockdata
- Manuel registrering virker
- Backup (eksport/import/merge) virker

## 5. Hvad der ikke virker / seneste problem

- **Adresseforslag virker ikke fra telefonen direkte.**
- Fejl: `TypeError: Network request failed`.
- DAWA virker fra **PC/backend**, men telefonen kan **ikke nå DAWA direkte**
  (typisk: telefonens forbindelse har ikke rigtigt internet til offentlige
  hosts, eller Androids netværkslag/WAF/TLS afviser kaldet).
- **Løsning (dette step):** adresseopslag i udvikling går via **backend** på
  PC'en: App/telefon → backend (PC) → DAWA.
- Appen skal stadig kunne bruges **manuelt** uden backend (ingen crash).

## 6. Vigtige beslutninger

- **Expo SDK 54 må IKKE opgraderes.**
- Appen må **ikke afhænge hårdt** af backend endnu (manuel fallback skal virke).
- Ingen live Boligsiden-scraping. Ingen crawling. Ingen auto-parsing af Boligsiden.
- Boligsiden er stadig **mock/testkilde**.
- Live **adressedata** er okay (officielle/offentlige danske adressedata).
- **BBR** er kun placeholder, indtil korrekt Datafordeler-adgang/API-key findes.
- **Service role keys / secrets må ALDRIG ind i appen** – kun i `backend/.env`.

## 7. Centrale filer

**App:**
- `src/screens/AddressFormScreen.tsx`
- `src/services/addressLookupService.ts`
- `src/services/backendApiClient.ts`
- `src/config/backend.ts`
- `src/context/AppContext.tsx`
- `src/types/index.ts`
- `src/utils/dreamHome.ts`
- `src/screens/FollowedAddressesScreen.tsx`
- `src/screens/SettingsScreen.tsx`

**Backend:**
- `backend/src/services/addressLiveService.ts`
- `backend/src/routes/addressRoutes.ts`
- `backend/src/server.ts`
- `backend/src/config/env.ts`
- `backend/src/routes/healthRoutes.ts`
- `backend/src/repositories/*`
- `backend/src/data/devStore.ts`

**Docs:**
- `docs/LIVE_PUBLIC_DATA_PLAN.md`
- `docs/SUPABASE_LOCAL_SETUP.md`
- `docs/LEGAL_DATA_ACCESS_NOTES.md`
- `docs/DATABASE_SCHEMA.md`

## STEP 14 – tilføjet
- **"Find drømmehus nær mig"** (`src/screens/FindNearMeScreen.tsx`): bruger
  **expo-location** (kun foreground, kun ved tryk – ingen baggrundslokation/tracking).
- Backend: `GET /api/address/reverse?lat=&lng=&radius=` (DAWA cirkel + reverse),
  returnerer nærliggende adresser sorteret efter afstand (distanceMeters).
- Valgt forslag gemmes som **verificeret** drømmehus (officialAddressId, normalizedKey,
  koordinater, `origin: location_reverse`, `addressVerified: true`), med tilbud om
  at hente BBR-data straks. Knapper på Dashboard + Mine drømmehuse.
- **Matrikel/skel-kort + kortvisning med pins = senere step** (ikke bygget nu).
- Live salgsstatus/-annoncer er fortsat IKKE implementeret (Boligsiden = mock).

## STEP 15 – tilføjet
- **lookupTrace + confidence + warnings** på hvert BBR-opslag (gemmes med data).
  Confidence: high (én klar boligbygning m. areal) / medium (flere mulige) /
  low (fallback til ikke-bolig) / none.
- **Bedre primær-bygningsvalg** i backendbbr (boligbygning m. areal > boligbygning >
  største bygning som fallback); flere boligbygninger giver warning + ikke high.
- **Manuel override** af primær bygning pr. drømmehus (`primaryBuildingOverrideId`,
  kun visning – rå data uændret); kan fjernes igen.
- App: **BBR-diagnose** i detaljer, confidence/warnings på kort, "Test BBR-diagnose"
  i Settings. Backend: `POST /api/bbr/diagnose-by-address` + trace i lookup.
- Backup inkluderer trace/confidence/warnings + override; merge: data m. trace
  vinder over uden.

## STEP 16-opfølgning – performance + auto-BBR
- **Find nær mig**: "Vis 5 mere" øger kun visibleCount (ingen ny GPS/backend-kald);
  GPS-position caches 60 s ("Bruger seneste placering" + "Opdater placering"-knap);
  request-guard mod dobbeltkald; GPS-timeout (8 s) + fallback til seneste kendte;
  adskilte loading-states + "Viser X af Y adresser".
- **Auto-BBR efter gemt drømmehus** (FindNearMe + AddressForm): huset gemmes først,
  derefter hentes BBR automatisk (kan slås fra: Indstillinger → "Hent ejendomsdata
  automatisk…", default til). Springer over hvis backend ej aktiv, data friskt
  (<24t), eller opslag allerede kører (dobbeltkald-guard). BBR-fejl blokerer ikke
  gemningen. Dashboard "Mangler data" + kort opdateres uden genstart.
- Backend reverse returnerer nu også totalCount/returnedCount (appen styrer "vis 5 mere").

## STEP 16 – forenklet (UX)
- **Dashboard**: 3 nøgletal (Drømmehuse / Til salg / Mangler data) + status (sidste
  opdatering, backend til/fra) + prioriterede knapper ("Kom i gang" vs "Mere").
- **Mine drømmehuse**: kort viser det vigtigste først (status, verificering, BBR-overblik
  m. grundareal, dataalder); øvrige handlinger samlet under **"Flere handlinger"**.
- **Find nær mig**: 5 nærmeste først, **"Vis 5 mere"**, radius 25/50/100/200 m, afstand
  "X m væk", "Tættest på dig", forslag om større radius ved få resultater.
- **BBR-detaljer**: "Det vigtigste" øverst (type/areal/byggeår/grund/tag/varme/øvrige);
  diagnose foldet sammen som standard.
- Ens statusord (Adresse verificeret / Manuel adresse; Live BBR-data / Mockdata; osv.),
  bedre tomme tilstande og venligere fejlbeskeder. Ingen funktioner fjernet.

## 8. Næste anbefalede step (efter STEP 16)

- Vis BBR-nøgletal (areal/byggeår) direkte i match-/dashboard-oversigt.
- Energimærke (kræver separat tjeneste/aftale) – ikke i scope endnu.
- Beslut endelig arkitektur: behold backendbbr separat (anbefalet) vs. flyt ind i `backend/`.
- Auto-opdater BBR ved app-start for forældede (>30 dage) drømmehuse.
- (Uændret) Live salgsannoncer kræver fortsat lovlig/stabil adgang – ikke nu.

## STEP 13 – tilføjet
- **Backup**: `propertyPublicData` (BBR pr. drømmehus) er nu med i eksport/import/merge.
  Merge: live-data vinder over mock; ellers nyeste `fetchedAt`; ingen dubletter.
- **Cache pr. drømmehus** (additivt på FollowedAddress): `husnummerId`/`adgangsadresseId`,
  `bbrLookupKey`, `bbrLastLookupAt`, `bbrLastSuccessfulLookupAt`, `bbrLastErrorAt`,
  `bbrLastErrorMessage`. Backend bruger cached `husnummerId` → springer DAWA-opslag over.
- **Opdater alle**: "Opdater manglende/forældede" (springer data <24t over) + "Tving alle".
  Sekventielt, crasher ikke ved enkeltfejl, klar besked hvis backendbbr (3002) er nede.
- **UI**: dataalder ("opdateret for X dage siden"), >30 dage = "kan være forældet",
  fejl pr. hus (beholder tidligere gode data), backend/BBR-online-status i Settings.

## 9. Ting der ikke må ændres uden grund

- Expo SDK 54
- Eksisterende app-flow
- Eksisterende drømmehus-data (alt nyt er additivt/optional)
- Backup/import
- Backend/devStore som default
- Mock Boligsiden-struktur
- Ingen live scraping

## 10. Sådan kører/tester du (fysisk telefon + backend)

1. Start backend:
   ```
   cd backend
   npm run dev
   ```
   (kører på http://localhost:3001)
2. Find PC'ens IP: `ipconfig` → "IPv4 Address" (fx `192.168.0.33`).
3. I appen: Settings → "Backend / sync" → sæt base URL til `http://<PC-IP>:3001`
   og slå backend til (eller sæt det i `src/config/backend.ts`).
4. Telefon og PC skal være på **samme WiFi**.
5. Hurtigst i appen: **Indstillinger → Backend / sync → "Brug foreslået backend"**
   (gætter PC-IP ud fra Expo/Metro), tryk derefter "Test backend-forbindelse".
6. Hvis det ikke virker (i rækkefølge):
   - **Kør kun ÉN backend** – luk gamle instanser (de blokerer porten →
     "connection refused"):
     ```powershell
     netstat -ano | findstr :3001     # find PID
     taskkill /PID <PID> /F           # luk gammel, start "npm run dev" igen
     ```
   - `netstat` skal vise `0.0.0.0:3001 ... LISTENING` (ikke 127.0.0.1).
   - PC og telefon skal være på **samme subnet** (begge `192.168.0.x`).
   - Firewall for **alle profiler** (ikke kun Private):
     ```powershell
     New-NetFirewallRule -DisplayName "BoligVagt Backend 3001" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow -Profile Any
     ```
   - Slå evt. router-"AP/client isolation" fra.
   - Åbn `http://<PC-IP>:3001/health` i **telefonens browser** – virker den ikke,
     er problemet LAN/firewall/subnet (ikke DAWA-koden).

> Backend lytter på `0.0.0.0:3001` (env `HOST=0.0.0.0`) og logger Local- + LAN-URL'er
> (fx `http://192.168.0.33:3001`) ved opstart. Verificeret: LAN-URL svarer fra PC'en.
