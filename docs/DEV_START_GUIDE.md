# DEV START GUIDE – BoligVagt DK (to backends + app)

BoligVagt DK kører nu med **to backends** + Expo-appen:

| Del | Port | Mappe | Formål |
|---|---|---|---|
| Hovedbackend | 3001 | `backend/` | App-API: adresseopslag + BBR-proxy |
| BBR-backend | 3002 | `backendbbr/` | Ægte BBR-data fra Datafordeler (isoleret) |
| App (Expo) | 8081 (Metro) | rod | React Native-app (Expo Go, SDK 54) |

Dataflow: **app → backend 3001 → backendbbr 3002 → Datafordeler BBRPublic**

## Start (3 terminaler)

**Terminal 1 – BBR-backend (start denne FØRST):**
```powershell
cd backendbbr
npm.cmd run dev
```
Kræver `backendbbr/.env` med Datafordeler-tjenestebruger
(`DATAFORDELER_USERNAME` + `DATAFORDELER_PASSWORD`).

**Terminal 2 – hovedbackend:**
```powershell
cd backend
npm.cmd run dev
```

**Terminal 3 – app:**
```powershell
npx expo start -c
```

> Genveje fra projektroden (valgfrit): `npm run backend:bbr`, `npm run backend`, `npm run app`.

## På telefonen (Expo Go, samme WiFi som PC)
- Backend-URL i appen: `http://192.168.0.33:3001` (PC'ens LAN-IP – find med `ipconfig`).
- Telefonen taler KUN med 3001. backendbbr (3002) kaldes server-side af 3001.

## Test (browser/curl på PC)
```powershell
# Health
curl http://localhost:3001/health      # bbrMode=live, bbrBackendReachable=true
curl http://localhost:3002/health      # hasDatafordelerConfig=true

# BBR live for Skolevangsvej 7 (via hovedbackend)
curl -X POST http://localhost:3001/api/bbr/lookup-by-address ^
  -H "Content-Type: application/json" ^
  -d "{\"streetName\":\"Skolevangsvej\",\"houseNumber\":\"7\",\"postalCode\":\"8450\",\"city\":\"Hammel\"}"

# Direkte mod BBR-backend (kræver husnummer-id = DAWA adgangsadresse-id)
curl http://localhost:3002/api/bbr/by-husnummer/0a3f5093-d3e3-32b8-e044-0003ba298018
```

## Test i appen
1. Indstillinger → Backend / sync → skriv `192.168.0.33:3001` → **Test backend-forbindelse**.
2. Indstillinger → Ejendomsdata / BBR → **Vis BBR-status** (skal vise "Live BBR (via backendbbr)") + **Test BBR-opslag**.
3. Mine drømmehuse → **Opdater ejendomsdata for alle** (eller pr. hus: "Hent/Opdater ejendomsdata").
4. Tryk **Se ejendomsdata** for opdelt visning (Overblik / Primær bolig / Enheder / Øvrige bygninger).

## Test-rækkefølge (anbefalet)
1. `http://localhost:3002/health` (backendbbr) → `hasDatafordelerConfig:true`
2. `http://localhost:3001/health` (hovedbackend) → `bbrMode:live`, `bbrBackendReachable:true`
3. App → Indstillinger → **Test backend-forbindelse**
4. App → Indstillinger → **Test backend adresseopslag**
5. App → Indstillinger → Ejendomsdata/BBR → **Vis BBR-status** + **Test BBR-opslag**
6. App → **Opdater manglende/forældede** (eller **Tving opdatering af alle**)

## Fejlsøgning
- **EADDRINUSE** = backend kører allerede på porten. Luk den gamle:
  `netstat -ano | findstr :3001` → `taskkill /PID <PID> /F`.
- **npm.ps1 kan ikke køres** (PowerShell-policy) → brug **`npm.cmd run dev`**.
- **Telefon kan ikke nå backend** → brug PC'ens IP (`http://192.168.0.33:3001`), IKKE `localhost`
  (localhost er telefonen selv). Telefon + PC skal være på samme WiFi.
- **Chrome HTTPS-fejl (ERR_SSL_PROTOCOL_ERROR)** på telefonen → skriv `http://` foran
  (lokal backend kører HTTP, ikke HTTPS), eller test direkte i appen.
- `bbrBackendReachable=false` på 3001 → backendbbr (3002) kører ikke, eller forkert `BBRBBR_BASE_URL`.
- 3002 `/api/bbr/test` → 503 = credentials mangler i `backendbbr/.env`; 502/403 = forkerte credentials.
- "connection refused" fra telefon → tjek samme WiFi, firewall (port 3001), og at backend kører.
- Gammelt 148 m²-tal på et drømmehus → tryk **Opdater ejendomsdata** (gammel mock erstattes af live).
