# BoligVagt DK – Live offentlige data (STEP 10)

> STEP 10 tilføjer den **første lovlige live-datafunktion**: dansk
> adressevalidering mod **officielle/offentlige adressedata**. Det er **ikke**
> salgsannoncer, og der er **ingen scraping**.

## Hvad bruger vi live i STEP 10?

- **Adresseopslag/-validering** via officielle danske adressedata (DAWA i
  prototypen). Bruges til at:
  - verificere et drømmehus mod en rigtig adresse,
  - gøre `normalizedKey`, koordinater, kommune, postnummer og by mere præcise,
  - markere drømmehuse som **"Adresse verificeret"**.

Det er ægte live-data – men kun **adressedata**, ikke boligannoncer.

## Hvad bruger vi IKKE live (stadig)?

- **Salgsannoncer fra Boligsiden er stadig IKKE live.** De er fortsat mock/testdata.
- Ingen scraping, crawling eller automatisk parsing af Boligsiden.
- Live annoncer kræver senere **lovlig/stabil adgang** (officiel aftale/API) – se
  `LEGAL_DATA_ACCESS_NOTES.md`.

## GPS-baseret adresseforslag (STEP 14)

- **"Find drømmehus nær mig"**: appen henter telefonens GPS-position (via
  **expo-location**, kun foreground og kun ved tryk) og spørger backenden om
  nærliggende officielle adresser (DAWA reverse/cirkel-søgning).
- Endpoint: `GET /api/address/reverse?lat=&lng=&radius=` → adresser sorteret efter
  afstand i meter. Valgt forslag gemmes som **verificeret** drømmehus.
- **Ingen baggrundslokation, ingen tracking.** Kun adressedata – ingen salgsannoncer.
- **Senere step (ikke nu):** kortvisning med pins, samt matrikel/grund/skel via
  Datafordeler/Matriklen (polygonvisning). Bygges IKKE i STEP 14.

## BBR / offentlige ejendomsdata (STEP 11)

STEP 11 tilføjer **BBR/offentlige ejendomsdata** til drømmehuse: når et drømmehus
har en (helst verificeret) adresse, kan appen vise et **"Ejendomsdata"**-afsnit med
bygninger, arealer, byggeår, anvendelse mv.

- **BBR er IKKE salgsstatus** og er ikke Boligsiden. Det er offentlige grunddata.
- **Kører via backend** – appen har **aldrig** BBR-nøgle/Datafordeler-credentials.
- To modes (styres i `backend/.env`):
  - `BBR_USE_MOCK=true` (**default i STEP 11**): realistiske, men **opdigtede**
    mockdata, så UI-flowet kan testes uden en rigtig nøgle.
  - `BBR_USE_MOCK=false` (live-ready): kræver `BBR_API_BASE_URL` + `BBR_API_KEY`.
    Mangler de, svarer backend venligt `not_configured` (ingen crash). Selve
    Datafordeler-kaldet er forberedt som struktur (vi gætter ikke endpoints).
- Status-felter i `GET /health`: `bbrEnabled`, `bbrConfigured`, `bbrUseMock`,
  `bbrProvider`.
- Data gemmes **lokalt pr. drømmehus** i appen (overlever genstart). Hvert sæt
  data har `fetchedAt`, `provider` (mock/datafordeler) og `sourceAttribution`.

> Live BBR kræver korrekt **Datafordeler-adgang/API-key**, som vi **aldrig
> hardkoder** og **aldrig lægger i appen** – kun i `backend/.env`.

## Sådan virker adresseopslaget (STEP 10B)

- **Fritekst/autocomplete er hovedflowet.** Brugeren skriver fx "Skolevangsvej 190"
  og får forslag – **postnummer er IKKE påkrævet**.
- **Datavask/fuzzy fallback:** ved stavefejl ("Skolevangvej 190") eller ingen
  autocomplete-resultater prøves DAWA's datavask, som finder de nærmeste
  officielle adresser (med confidence).
- **Officiel adresse er sandheden:** brugerens by kan være et supplerende
  bynavn/lokalområde (fx "Sall"), mens den officielle postby er en anden (fx
  "8450 Hammel"). Derfor verificeres primært på **vejnavn + husnummer**, og vi
  gemmer `officialAddressId` + `normalizedKey` fra DAWA – ikke brugerens fritekst-by.
- **Validering** accepterer både fritekst (`{ query }`) og strukturerede felter,
  og kræver ikke postnummer/by.

> **Vigtig STEP 10B-fix:** DAWA hostes nu på **`https://api.dataforsyningen.dk`**.
> Den gamle host `api.dawa.dk` svarer 404 – det var årsagen til, at verificering
> ikke virkede i STEP 10. Base-URL'en er nu rettet (med fallback) både i backend
> og i appens lokale opslag.

## Arkitektur: skift datakilde uden UI-ændring

- Backend har en **isoleret adresse-adapter** (`addressLiveService`), så vi senere
  kan skifte fra DAWA til fx Datafordeleren uden at ændre routes/app.
- Appen kalder enten **backend** (hvis aktiveret) eller bruger sit **lokale**
  adresseopslag som fallback. Slår man backend fra, virker appen stadig.
- Hvis adressetjenesten er nede, falder appen tilbage til **manuel** indtastning.

## Flow i appen

1. Brugeren udfylder adressen på et drømmehus.
2. Trykker **"Verificér adresse"**.
   - Backend aktiv → `POST /api/address/validate`.
   - Ellers → lokalt adresseopslag (DAWA via app-servicen).
3. Ved succes: drømmehuset markeres **"Adresse verificeret"** og gemmer
   `officialAddressId`, koordinater, kommune og `normalizedKey`.
4. Ved fejl/ikke fundet: **"Manuel adresse"** – kan stadig gemmes.

## Næste skridt

- Test/forbedr BBR med gyldige Datafordeler-credentials.
- Overvej at flytte alt adresseopslag til backend (så appen ikke kalder DAWA direkte).
- Fortsat: **ingen live Boligsiden-annoncer** før lovlig adgang er afklaret.
