# backendbbr – isoleret BBR-backend (ægte Datafordeler-data)

En lille, **isoleret** Node.js + TypeScript + Express-backend, der **kun** bruges
til at bygge og teste **ægte BBR-opslag** fra Datafordeleren (BBRPublic).

> **Adskilt med vilje.** Den eksisterende `backend/` (port 3001) ændres ikke.
> `backendbbr/` kører på **port 3002**. Når ægte data virker her, beslutter vi
> bagefter, om koden flyttes ind i `backend/`, eller om `backend/` skal kalde
> `backendbbr/` som intern service.

## Vigtige principper

- **Ingen mockdata. Ingen falske fallback-tal.** Hvis Datafordeler fejler,
  returneres en tydelig fejl.
- **Credentials ligger KUN i `backendbbr/.env`** – aldrig i appen/frontend.
- Username/password **logges aldrig** (URL'er maskeres som `username=***`).

## Opsætning

1. Installer afhængigheder:
   ```bash
   cd backendbbr
   npm install
   ```
2. Opret `.env` ud fra skabelonen og indsæt din **Datafordeler-tjenestebruger**
   (opret en på datafordeler.dk med adgang til BBR):
   ```bash
   copy .env.example .env      # Windows (PowerShell/cmd)
   # cp .env.example .env      # macOS/Linux
   ```
   Udfyld i `.env`:
   ```
   DATAFORDELER_BBR_BASE_URL=https://services.datafordeler.dk/BBR/BBRPublic/1/REST
   DATAFORDELER_USERNAME=dit-brugernavn
   DATAFORDELER_PASSWORD=dit-password
   ```
   > Læg ALDRIG rigtige credentials i `.env.example`.

## Start

```bash
npm run dev        # tsx watch (udvikling), port 3002
# eller
npm run build && npm start
```

Ved opstart logges Local- og LAN-URL'er, samt om credentials er sat.

## Endpoints

### `GET /health`
Viser om backendbbr kører, og om credentials er sat (aldrig selve password).
```bash
curl http://localhost:3002/health
```

### `GET /api/bbr/test`
Live count-kald mod Datafordeler:
`/bygning?username=...&password=...&format=json&count=true&status=6`.
Returnerer rå JSON ved succes; `503` uden credentials; `502` ved fejl fra Datafordeler.
```bash
curl http://localhost:3002/api/bbr/test
```

### `GET /api/bbr/by-husnummer/:husnummerId`
Henter **bygning + enhed + grund** LIVE for et husnummer-id og returnerer både
`rawData` og `mappedData`.
```bash
curl http://localhost:3002/api/bbr/by-husnummer/<husnummer-uuid>
```
- `husnummerId` er BBR/DAR's **husnummer-id** (UUID). (Det kan fx udledes fra en
  adgangsadresse – DAWA/adgangsadresser har et `husnummer`-id.)
- **Grundareal:** BBR's `grund` via Husnummer giver normalt **ikke** grundareal –
  det stammer fra **Matrikel/Jordstykke** og kræver en separat opslagskæde. Det
  skrives tydeligt i `errors`/`mappedData.noter`, og der opdigtes intet tal.

#### `mappedData` (best-effort udledning fra rå BBR)
- `boligareal` (byg039), `bebyggetAreal` (byg041), `bygningsareal` (byg038)
- `grundareal` (null medmindre tilgængeligt – se note)
- `opførelsesår` (byg026), `ombygningsår` (byg027)
- `anvendelse` (byg021 – kode + best-effort tekst)
- `tagmateriale` (byg033), `ydervæg` (byg032), `opvarmning` (byg056)
- `antalBygninger`, `antalEnheder`, `bbrIds` (tekniske nøgler), `primærBygningId`

> Rå kode returneres altid; tekst kun hvis koden er kendt i en lille kodeliste.
> Hele det rå svar ligger i `rawData`, så intet går tabt.

## Typecheck

```bash
npm run typecheck      # tsc --noEmit
```

## Status / næste skridt

Når `GET /api/bbr/by-husnummer/:id` giver ægte data hos dig, beslutter vi:
1. flytte koden ind i `backend/` (erstatte mock i `bbrService`), **eller**
2. lade `backend/` kalde `backendbbr/` som intern service.
