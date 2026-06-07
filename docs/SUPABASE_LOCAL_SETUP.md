# BoligVagt DK – Lokal Supabase-opsætning (STEP 9)

> **Supabase er OPTIONAL.** Backend kører som standard på den lokale in-memory
> **devstore** og kræver hverken Docker, Supabase eller en database for at virke.
> Denne guide er til, når du SENERE vil prøve PostgreSQL/Supabase.

## Hvad skal Supabase bruges til?

Senere skal Supabase/PostgreSQL erstatte den in-memory devstore, så data
gemmes rigtigt (og kan deles mellem enheder, med login). Se
`README_BACKEND_PLAN.md` og `DATABASE_SCHEMA.md`.

I STEP 9 er Supabase **kun forberedt**:
- SQL-migrations ligger i `supabase/migrations/`.
- Backend kan *vælge* Supabase via `BACKEND_STORE=supabase`, men gør det ikke som standard.

## Forudsætninger

- **Docker Desktop** (Supabase kører lokalt i Docker).
- **Supabase CLI** – se https://supabase.com/docs/guides/cli

## Kom i gang (lokalt)

Fra projektroden:

```bash
# 1) Initialisér Supabase i projektet (opretter bl.a. supabase/config.toml)
supabase init

# 2) Start lokal Supabase (Postgres, Studio m.m. i Docker)
supabase start

# 3) Kør migrations + seed (nulstiller den lokale db og kører alt i supabase/migrations)
supabase db reset
```

`supabase start` udskriver bl.a. en **API URL** (typisk `http://localhost:54321`)
og nøgler, herunder en **service_role** key.

> Migrations i `supabase/migrations/` køres i rækkefølge:
> - `001_initial_schema.sql` – tabeller, indexes, constraints, triggers, RLS (forberedt)
> - `002_seed_dev_data.sql` – dev-bruger, datakilder, 2 drømmehuse, søgning, listings (idempotent)

## Skift backend til Supabase

Lav en `.env` i `backend/` (kopiér fra `.env.example`) og sæt:

```
BACKEND_STORE=supabase
SUPABASE_URL=http://localhost:54321
SUPABASE_SERVICE_ROLE_KEY=<service_role key fra "supabase start">
```

Genstart backend (`npm run dev`). Tjek `GET /health`:

```json
{ "ok": true, "store": "supabase", "databaseConfigured": true }
```

> Hvis `BACKEND_STORE=supabase` men URL/nøgle mangler, falder backend **venligt**
> tilbage til devstore (og logger en advarsel) – den crasher ikke.

## ⚠️ Sikkerhed

- **`SUPABASE_SERVICE_ROLE_KEY` er hemmelig** og giver fuld adgang (bypasser RLS).
- Den må **KUN** ligge i `backend/.env` – **ALDRIG** i appen eller i git.
- Læg aldrig rigtige nøgler i `.env.example`.

## Status i STEP 9

- `supabaseRepository` er **delvist implementeret** og **endnu ikke testet** mod
  en kørende database. Fuld migrering af alle services sker i STEP 10.
- RLS er slået til på bruger-tabeller, men **uden policies endnu** (service role
  bypasser RLS). Policies strammes, når rigtig auth bygges.
