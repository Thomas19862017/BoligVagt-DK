# BoligVagt DK – Noter om lovlig dataadgang

> Praktiske noter om adgang til boligdata. Dette er **ikke juridisk rådgivning** –
> det er en huskeliste for at holde projektet på den rigtige side. Søg konkret
> juridisk vurdering før en kommerciel lancering.

## Hovedprincip

- Data fra **Boligsiden / Boliga / mæglere** må **ikke** uden videre antages at
  være frit "scrape-bare". At data er offentligt synlige er ikke det samme som
  ret til at indsamle og genbruge dem kommercielt.
- **Private eksperimenter ≠ kommerciel ret til data.** En prototype til eget brug
  giver ikke rettigheder til en kommerciel tjeneste.

## Hvad appen gør i dag (lovligt og sikkert)

- Bruger **mockdata** (opdigtede boliger) – ingen rigtige data hentes.
- **Manuel import**: brugeren skriver selv oplysninger ind fra en bolig, de selv
  har fundet. Appen henter/parser **intet** automatisk.
- **Links til åbne søgninger**: "Åbn på Boligsiden" åbner blot brugerens browser.
  Det er en almindelig brugerhandling, ikke indsamling.

## Hvad vi IKKE gør (og ikke må)

- Ingen automatisk scraping/crawling af Boligsiden eller mæglersider.
- Ingen omgåelse af **login, captcha, rate limits** eller andre tekniske
  begrænsninger.
- Ingen ignorering af `robots.txt` eller brugsbetingelser.
- Ingen lagring af personfølsomme ejerdata.

## Fremtidige lovlige muligheder (kommerciel version)

1. **Officiel aftale / API** med en datakilde (fx Boligsiden/Boliga partner-API).
2. **Samarbejde med mæglere** om at levere deres annoncer.
3. **Brugerinitieret manuel import** (som i dag) – altid tilladt.
4. **Links til åbne søgninger** – altid tilladt.
5. **Backend der KUN bruger tilladte datakilder** med dokumenteret hjemmel.

## Arkitektur-konsekvens

- Appen er bygget med en **kilde-adapter-struktur** (`DataSource`-interface).
- Det betyder, at vi senere kan **skifte datakilde uden at ændre UI** – en kilde,
  der bygger på en lovlig aftale/API, kan sættes ind i stedet for mock.
- Backend-scheduleren skal kun køre adaptere mod kilder, hvor der er hjemmel.

## Tjekliste før kommerciel live-data

- [ ] Er der en skriftlig aftale/API-adgang til kilden?
- [ ] Overholder vi kildens vilkår og rate limits?
- [ ] Indsamler vi kun det nødvendige (ingen personfølsomme ejerdata)?
- [ ] Har brugeren et tydeligt billede af, hvor data kommer fra?
- [ ] Er der en juridisk vurdering af GDPR/ophavsret/databaserettigheder?
