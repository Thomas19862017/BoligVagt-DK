# BoligVagt DK – Backend-prototype (STEP 8)

Dette er en **lokal backend-prototype** i Node.js + TypeScript + Express.
Den demonstrerer den fremtidige arkitektur (se `../docs/`).

> **Appen afhænger IKKE af denne backend.** BoligVagt DK-appen virker fortsat
> 100% lokalt i Expo Go uden at backenden kører. Backenden er kun til
> demonstration og videreudvikling.

## Hvad er det?

- Et REST API med dream homes, saved searches, matches, notifikationer,
  manuel registrering, kilder og et mock scan-flow.
- Data ligger **in-memory** (nulstilles ved genstart). Dette `devStore`
  erstattes senere af PostgreSQL/Supabase.
- Boligsiden er stadig **mock** – ingen live-scraping. Live-data kræver senere
  lovlig/stabil adgang (se `../docs/LEGAL_DATA_ACCESS_NOTES.md`).
- Ingen rigtig auth – alt kører som en fast `dev-user-1`.

## Installation og start

```bash
cd backend
npm install
npm run dev
```

Backend kører nu på: **http://localhost:3001**

(Du kan kopiere `.env.example` til `.env` for at ændre `PORT`/`CORS_ORIGIN`.)

Andre scripts:
- `npm run build` – kompilér TypeScript til `dist/`
- `npm start` – kør den byggede version (`node dist/index.js`)

## Datalag (devstore / Supabase) – STEP 9

Backend har nu et **repository-lag** (`src/repositories/`), så datalaget kan
udskiftes. Vælges via `BACKEND_STORE` i `.env`:

- `BACKEND_STORE=devstore` (**default**) – lokal in-memory store. Kræver intet.
- `BACKEND_STORE=supabase` – PostgreSQL/Supabase (optional, ikke testet endnu).

Tjek hvilket datalag der er aktivt på `GET /health` (`store` + `databaseConfigured`).
Hvis `supabase` vælges men ikke er konfigureret, falder backend **venligt** tilbage
til devstore (ingen crash).

SQL-skema + seed ligger i `../supabase/migrations/`. Se
`../docs/SUPABASE_LOCAL_SETUP.md` for at køre Supabase lokalt.

> ⚠️ `SUPABASE_SERVICE_ROLE_KEY` er hemmelig og må KUN ligge i `backend/.env`,
> aldrig i appen.

## Endpoints

| Metode | Sti | Formål |
|---|---|---|
| GET | `/health` | Status |
| GET | `/api/dream-homes` | Liste |
| POST | `/api/dream-homes` | Opret |
| PATCH | `/api/dream-homes/:id` | Opdatér |
| DELETE | `/api/dream-homes/:id` | Slet |
| GET | `/api/saved-searches` | Liste |
| POST | `/api/saved-searches` | Opret |
| PATCH | `/api/saved-searches/:id` | Opdatér |
| DELETE | `/api/saved-searches/:id` | Slet |
| GET | `/api/matches` | Liste |
| GET | `/api/matches/:id` | Ét match |
| GET | `/api/notifications` | Liste |
| PATCH | `/api/notifications/:id/read` | Markér læst |
| POST | `/api/notifications/mark-all-read` | Markér alle læst |
| GET | `/api/sources` | Datakilder |
| POST | `/api/scan/manual-run` | Kør mock-scan |
| GET | `/api/scan/history` | Scan-historik |
| POST | `/api/manual-listings` | Manuel registrering |
| GET | `/api/address/suggestions?q=...` | Adresseforslag (live, officielle data) |
| GET | `/api/address/reverse?lat=&lng=&radius=` | Find nær mig: adresser nær GPS-position |
| GET | `/api/address/details/:id` | Adressedetaljer |
| POST | `/api/address/validate` | Validér adresse |
| POST | `/api/bbr/lookup-by-address` | BBR-opslag (mock/live-ready) |
| GET | `/api/bbr/test` | Test-kald mod rigtig Datafordeler BBRPublic (kræver tjenestebruger) |

> **Adresse-endpoints (STEP 10/10B)** bruger officielle/offentlige danske
> adressedata (DAWA på **Dataforsyningen** – `api.dawa.dk` er deprecated/404).
> Fritekst/autocomplete er hovedflowet (postnummer er **ikke** påkrævet), og
> datavask/fuzzy bruges ved stavefejl. `validate` accepterer både `{ query }` og
> strukturerede felter. Officiel adresse-id/`normalizedKey` er sandheden, da
> brugerens by kan være et lokalområde (fx "Sall" vs. officiel "8450 Hammel").
> Det er KUN adressedata – ikke salgsannoncer, ingen scraping. Se
> `../docs/LIVE_PUBLIC_DATA_PLAN.md`.
>
> **BBR / offentlige ejendomsdata (STEP 11)** kører via `POST /api/bbr/lookup-by-address`
> i to modes (styres i `.env`): `BBR_USE_MOCK=true` (**default**) giver realistiske,
> men opdigtede mockdata, så UI kan testes uden nøgle. `BBR_USE_MOCK=false` er
> live-ready og kræver `BBR_API_BASE_URL` + `BBR_API_KEY`; mangler de, svarer den
> venligt `not_configured` (ingen crash). BBR er **ikke** salgsstatus, og
> credentials ligger **kun** i `backend/.env` – aldrig i appen. Status ses i
> `GET /health` (`bbrEnabled`, `bbrConfigured`, `bbrUseMock`, `bbrProvider`).
>
> ```bash
> # BBR-opslag (mock som default) – returnerer bygninger/enheder/arealer
> curl -X POST http://localhost:3001/api/bbr/lookup-by-address ^
>   -H "Content-Type: application/json" ^
>   -d "{\"streetName\":\"Skolevangsvej\",\"houseNumber\":\"7\",\"postalCode\":\"8450\",\"city\":\"Hammel\"}"
> ```
>
> **Rigtig Datafordeler-tjeneste:** `GET /api/bbr/test` kalder den officielle
> **BBRPublic (Rest)** server-side med en **tjenestebruger** (username/password).
> Sæt `DATAFORDELER_USERNAME` + `DATAFORDELER_PASSWORD` i `backend/.env` (opret en
> tjenestebruger på datafordeler.dk). Credentials ligger KUN i `.env`, logges aldrig,
> og maskeres i svaret (`username=***`). Den udfører:
> `GET {DATAFORDELER_BBR_BASE_URL}/bygning?username=...&password=...&format=json&count=true&status=6`
> og returnerer rå JSON fra Datafordeler. Uden credentials → `503` (not configured);
> forkerte credentials → `502` med Datafordelers HTTP-status (fx 403).
>
> ```bash
> curl http://localhost:3001/api/bbr/test
> ```

## Test i browser / curl

I browseren kan du åbne GET-endpoints direkte, fx:
- http://localhost:3001/health
- http://localhost:3001/api/dream-homes
- http://localhost:3001/api/matches

Med curl:

```bash
# Status
curl http://localhost:3001/health

# Liste drømmehuse (seedet med Skolevangsvej 190, Sall)
curl http://localhost:3001/api/dream-homes

# Opret et drømmehus
curl -X POST http://localhost:3001/api/dream-homes ^
  -H "Content-Type: application/json" ^
  -d "{\"street\":\"Birkevej\",\"houseNumber\":\"7\",\"postalCode\":\"8900\",\"city\":\"Randers C\"}"

# Kør et mock-scan (finder drømmehus-match for Skolevangsvej 190)
curl -X POST http://localhost:3001/api/scan/manual-run

# Se matches og notifikationer
curl http://localhost:3001/api/matches
curl http://localhost:3001/api/notifications

# Manuel registrering knyttet til et drømmehus
curl -X POST http://localhost:3001/api/manual-listings ^
  -H "Content-Type: application/json" ^
  -d "{\"dreamHomeId\":\"dh_seed_sall\",\"price\":2795000,\"url\":\"https://www.boligsiden.dk/...\"}"

# Adresseforslag (live officielle adressedata)
curl "http://localhost:3001/api/address/suggestions?q=Skolevangsvej%20190"

# Validér en adresse (fritekst – uden postnummer)
curl -X POST http://localhost:3001/api/address/validate ^
  -H "Content-Type: application/json" ^
  -d "{\"query\":\"Skolevangsvej 190 Sall\"}"

# Validér struktureret (by "Sall" -> verificeres til officiel 8450 Hammel)
curl -X POST http://localhost:3001/api/address/validate ^
  -H "Content-Type: application/json" ^
  -d "{\"streetName\":\"Skolevangsvej\",\"houseNumber\":\"190\",\"city\":\"Sall\"}"

# BBR-opslag (placeholder indtil BBR_ENABLED=true + credentials)
curl -X POST http://localhost:3001/api/bbr/lookup-by-address ^
  -H "Content-Type: application/json" ^
  -d "{\"streetName\":\"Skolevangsvej\",\"houseNumber\":\"190\",\"postalCode\":\"8450\"}"
```

## Aktivér backend i appen (valgfrit)

Appen virker uden backend. Vil du bruge backendens adressevalidering fra appen:

1. I `src/config/backend.ts`: sæt `BACKEND_ENABLED = true`.
2. På en fysisk telefon: sæt `BACKEND_BASE_URL` til PC'ens IP, fx
   `http://192.168.0.33:3001` (find med `ipconfig`), telefon + PC på samme wifi.
3. Drømmehusformularens "Verificér adresse" og kortets "Hent ejendomsdata"
   kalder så backenden. Slår du backend fra igen, bruger appen sit lokale
   adresseopslag som fallback.

## Adresseopslag via backend (anbefalet på fysisk telefon)

Mange Android-telefoner kan ikke nå adressetjenesten (DAWA) direkte og giver
`TypeError: Network request failed`, mens PC'en sagtens kan. Derfor bør
adresseopslag i udvikling gå via backenden (App/telefon → backend på PC → DAWA).

Sådan sætter du det op:

1. Start backend:
   ```bash
   cd backend
   npm run dev
   ```
2. Find PC'ens IP:
   ```bash
   ipconfig    # se "IPv4 Address", fx 192.168.0.33
   ```
3. I appen: **Indstillinger → Backend / sync**:
   - slå **"Brug backend"** til,
   - sæt **Backend-adresse** til `http://<PC-IP>:3001` (fx `http://192.168.0.33:3001`),
   - tryk **Test backend-forbindelse** og **Test backend adresseopslag**.
4. Telefon og PC skal være på **samme WiFi**.
5. Hvis det ikke virker (fejlsøgning i rækkefølge):
   - **Kør kun ÉN backend.** En gammel/efterladt instans kan blokere porten →
     "connection refused". Tjek og luk gamle:
     ```powershell
     netstat -ano | findstr :3001        # find PID i sidste kolonne
     taskkill /PID <PID> /F              # luk den gamle, start så "npm run dev" igen
     ```
   - **Bekræft at den lytter på alle interfaces:** `netstat` skal vise
     `0.0.0.0:3001 ... LISTENING` (ikke `127.0.0.1:3001`).
   - **Samme net/subnet:** PC og telefon skal være på samme router/subnet. Tjek
     PC'ens IP (`ipconfig` → IPv4) og telefonens WiFi-IP – de skal begge være
     `192.168.0.x`. (PC på Ethernet + telefon på WiFi er fint, hvis samme router.)
   - **Firewall-profil skal matche dit netværk.** Se profilen:
     ```powershell
     Get-NetConnectionProfile | Select-Object Name, InterfaceAlias, NetworkCategory
     ```
     Reglen herunder dækker alle profiler (Private/Public/Domain):
     ```powershell
     New-NetFirewallRule -DisplayName "BoligVagt Backend 3001" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow -Profile Any
     # eller udvid en eksisterende regel:
     Set-NetFirewallRule -DisplayName "BoligVagt Backend 3001" -Profile Any
     ```
   - **WiFi AP/klient-isolation:** nogle routere blokerer enheder fra at se
     hinanden. Slå "AP isolation"/"client isolation" fra i routeren.
   - Åbn til sidst `http://<PC-IP>:3001/health` i **telefonens browser**.
     - Virker den → appen kan også bruge samme base-URL.
     - Virker den IKKE → det er **LAN/firewall/subnet**, ikke DAWA-koden.

> **Tip (auto-detect):** I appen kan du under **Indstillinger → Backend / sync**
> trykke **"Find backend automatisk"** / **"Brug foreslået backend"**. Appen gætter
> PC'ens IP ud fra Expo/Metro-host og foreslår `http://<PC-IP>:3001`.

> **Serveren lytter på `0.0.0.0:3001`** og udskriver ved opstart både PC- og
> LAN-URL'er (fx `http://192.168.0.33:3001`).

> Manuel adresseindtastning virker altid – også uden backend.

> På Windows (cmd) bruges `^` til linjeskift som vist. I PowerShell kan du
> skrive kommandoen på én linje eller bruge backtick `` ` `` til linjeskift.

## Kald backend fra telefonen/appen senere

`localhost` på telefonen er **telefonen selv** – ikke din PC. For at appen på en
fysisk telefon kan nå backenden, skal du bruge **PC'ens lokale IP** på samme
wifi, fx:

```
http://192.168.0.33:3001
```

(Find IP'en med `ipconfig` på Windows – se "IPv4 Address".) I appen sættes dette
i `src/config/backend.ts` (`BACKEND_BASE_URL`), og `BACKEND_ENABLED` sættes til
`true`, når du vil teste forbindelsen. Backenden skal lytte på `0.0.0.0`
(Express gør det som standard), og PC'ens firewall skal tillade port 3001.

## Kendte begrænsninger

- Data er in-memory og nulstilles ved genstart.
- Ingen auth, ingen rigtige notifikationer (push/mail/SMS), ingen live-data.
- Kun mock Boligsiden-kilde.
- Ingen database endnu.

## Næste step (STEP 10)

- Flyt de resterende services (matches, notifikationer, scan, manuel) helt over
  på repository-laget.
- Implementér og test `supabaseRepository` mod en kørende lokal Supabase.
- Rigtig auth-prototype + RLS-policies.
- App-sync mod backend.
- Plan for rigtige push/mail/SMS.
