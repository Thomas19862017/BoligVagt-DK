# APK Build Guide – BoligVagt DK (Android, privat preview)

Denne guide forklarer, hvordan du bygger en **Android APK** af BoligVagt DK, som
kan installeres direkte på din Pixel-telefon **uden Expo Go**, og hvordan den
spiller sammen med backenden på din PC.

> Vigtigt: Dette er en **privat preview/test-APK** til brug på dit eget netværk
> med din lokale backend. Den er ikke beregnet til Google Play eller offentlig
> distribution. Til produktion bør backenden hostes med HTTPS (se nederst).

---

## A. Hvad APK'en er

En selvstændig Android-app (`.apk`), bygget i skyen via **EAS Build** (Expo
Application Services). Den indeholder hele app-koden (alle 5 faner: Hjem,
Drømmehuse, Find, Matches, Menu) og kan installeres på telefonen uden Expo Go.

## B. Hvad APK'en indeholder

- Hele React Native/Expo-appen (SDK 54).
- Bundmenu, drømmehuse, Find hus nær mig, matches, backup/import, indstillinger.
- Lokal datalagring på telefonen (AsyncStorage).
- Konfiguration der tillader almindelig HTTP til den lokale backend (cleartext),
  så telefonen kan tale med PC'en på samme wifi.

## C. Hvad APK'en IKKE indeholder

- **Ingen backend.** Hverken hovedbackend (3001) eller backendbbr (3002) er en del
  af APK'en. De kører på din PC.
- Ingen live salgsannoncer/Boligsiden-data (salgsstatus er stadig mock/testdata).
- Ingen login, betaling, rigtig push/SMS/mail.

## D. Hvad der stadig skal køre på PC'en

For at **live adresseopslag**, **Find hus nær mig** og **BBR/ejendomsdata** virker,
skal begge backends køre på din PC:

- **backendbbr** på port **3002** (live BBR via Datafordeler)
- **backend** (hovedbackend) på port **3001** (taler med backendbbr server-side)

Telefon og PC skal være på **samme wifi**, og appens backend-URL skal pege på
PC'ens lokale IP: **http://192.168.0.33:3001**.

Uden backend virker appen stadig (lokale funktioner: gemte drømmehuse, backup,
matches/testscan), men adresseopslag falder tilbage til et begrænset lokalt
opslag, og BBR/Find-nær-mig er ikke tilgængelige.

---

## E. Installér EAS CLI (engangs)

```powershell
npm install -g eas-cli
```

Tjek at den virker:

```powershell
eas --version
```

> Hvis PowerShell blokerer `npm`/`eas` med en sikkerhedsfejl (`npm.ps1 cannot be
> loaded ...`), så brug `npm.cmd` i stedet, eller kør PowerShell som administrator
> og sæt: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## F. Log ind på din Expo-konto

```powershell
eas login
```

(Opret evt. en gratis konto på https://expo.dev først.)

## G. Byg APK'en

Stå i projektmappen `C:\Users\Thoma\OneDrive\Skrivebord\Boligapp`.

Første gang (linker projektet til din Expo-konto og skriver et `projectId` ind i
app.json):

```powershell
eas build:configure
```

Byg så preview-APK'en:

```powershell
eas build -p android --profile preview
```

Build kører i skyen. Når den er færdig, får du et **download-link** (vises i
terminalen og på https://expo.dev under Builds). Hent `.apk`-filen derfra.

> Profiler i `eas.json`:
> - **preview** → installerbar `.apk` (det du skal bruge nu)
> - **development** → `.apk` med dev-client (til avanceret fejlsøgning)
> - **production** → `.aab` app-bundle (kun til Google Play senere)

## H. Installér APK'en på din Pixel

1. Overfør `.apk` til telefonen (download-link direkte på telefonen, eller USB).
2. Åbn filen på telefonen.
3. Tillad "Installér ukendte apps" for browseren/filhåndteringen, hvis Android
   spørger.
4. Installér og åbn **BoligVagt DK**.

## I. Sæt backend-URL i appen

APK'en er som standard sat op til at bruge **http://192.168.0.33:3001**, og
backend er slået **til**.

Hvis PC'ens IP er en anden (eller ændrer sig):

1. Åbn appen → fanen **Menu** → **Indstillinger**.
2. Under **Backend**: tjek at "Brug backend" er slået til.
3. Ret **backend-URL** til `http://DIN-PC-IP:3001`.
4. Tryk **Gem**, og brug **Test backend-forbindelse**.

Find PC'ens IP på Windows:

```powershell
ipconfig | Select-String IPv4
```

(Brug adressen på det wifi-netværk PC'en er på, fx `192.168.0.33`.)

## J. Start backenden (hver gang du vil teste live data)

Åbn to terminaler i projektmappen:

```powershell
# Terminal 1 – BBR-backend (port 3002)
cd backendbbr
npm.cmd run dev
```

```powershell
# Terminal 2 – hovedbackend (port 3001)
cd backend
npm.cmd run dev
```

Eller fra projektroden via npm-scripts:

```powershell
npm run backend:bbr   # port 3002
npm run backend       # port 3001
```

Tjek at de svarer:

```powershell
Invoke-RestMethod http://localhost:3001/health
Invoke-RestMethod http://localhost:3002/health
```

> Credentials til Datafordeler ligger KUN i `backendbbr/.env` (aldrig i appen).

---

## K. Typiske fejl og løsninger

| Symptom | Årsag | Løsning |
|---|---|---|
| "Backend svarer ikke" i appen | Backend kører ikke | Start `backend` (3001) og `backendbbr` (3002) på PC'en |
| Adresseopslag/BBR tomt | Forkert IP | Ret backend-URL i Indstillinger til PC'ens aktuelle IP |
| Intet svar overhovedet | Telefon og PC er ikke på samme wifi | Sæt begge på samme netværk (ikke gæste-wifi) |
| Virker i Expo Go men ikke i APK | HTTP blokeret i standalone build | Allerede løst via `expo-build-properties` → `usesCleartextTraffic: true` (kræver ny build) |
| `EADDRINUSE` ved start af backend | Port 3001/3002 optaget af gammel proces | Luk gamle node-processer, eller `Get-NetTCPConnection -LocalPort 3001` → `Stop-Process -Id <pid>` |
| `npm.ps1 cannot be loaded` | PowerShell execution policy | Brug `npm.cmd` i stedet for `npm` |
| Build fejler på manglende konto | Ikke logget ind | Kør `eas login` |

---

## Kommando-resumé

```powershell
# Engangs
npm install -g eas-cli
eas login
eas build:configure

# Byg APK
eas build -p android --profile preview

# Start backend (to terminaler)
cd backendbbr; npm.cmd run dev   # 3002
cd backend;    npm.cmd run dev   # 3001

# App backend-URL (sættes i Indstillinger)
http://192.168.0.33:3001
```

---

## Anbefalet senere – ikke implementeret nu

- **Host backend online med HTTPS** og fjern `usesCleartextTraffic` i en rigtig
  produktions-build (`production`-profilen bygger allerede `.aab`).
- **Saml backend + backendbbr** til én service (kræver omlægning – ikke gjort nu).
- **start-all script** der starter begge backends på én gang.
- **Rigtig push/login/sync** når appen skal bruges uden for dit eget netværk.
