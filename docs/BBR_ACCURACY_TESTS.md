# BBR-præcision: test og audit (STEP 15)

Sådan tester man, om appen viser de RIGTIGE BBR-oplysninger for en adresse, og
hvad man gør, hvis et match ser forkert ud.

> Kun offentlige adresse-/bygningsdata. Ingen private/personfølsomme ejerdata.

## Hvad betyder confidence?

| Confidence | Betydning |
|---|---|
| **high** | Officielt husnummer-id brugt, præcis én boligbygning med boligareal, ingen alvorlige advarsler. |
| **medium** | Officielt id brugt, men flere mulige boligbygninger/enheder – primær bygning valgt med heuristik. Bør kontrolleres. |
| **low** | Ingen klar boligbygning (fallback til største bygning), eller manglende arealer. Tjek manuelt. |
| **none** | Intet brugbart BBR-match. |

Appen viser confidence på drømmehus-kortet og i BBR-detaljer → "BBR-diagnose".

## Sådan tester du flere adresser

1. Start begge backends (se `DEV_START_GUIDE.md`).
2. I appen: tilføj/verificér adressen som drømmehus (eller brug "Find nær mig").
3. Tryk **Hent/Opdater ejendomsdata**.
4. Åbn **Se ejendomsdata → BBR-diagnose**.

Eller direkte mod backend (curl/browser):

```bash
curl -X POST http://localhost:3001/api/bbr/diagnose-by-address ^
  -H "Content-Type: application/json" ^
  -d "{\"streetName\":\"Skolevangsvej\",\"houseNumber\":\"7\",\"postalCode\":\"8450\",\"city\":\"Hammel\"}"
```

Svaret indeholder `confidence`, `warnings` og `lookupTrace`.

## Eksempel: Skolevangsvej 7, Sall, 8450 Hammel

- confidence: **high**
- primær bygning: parcelhus (kode 120), 86 m² bolig, 101 m² bebygget, 1963
- sekundær: Garage 27 m²
- enhed: 86 m² / 4 værelser / 1 toilet / 1 bad
- grundareal: 791 m² (kilde: dawa_jordstykke)
- warnings: ingen

## Hvad skal man kigge efter (audit)

- **Primær bygning**: er den valgte bygning faktisk boligen (ikke garage/udhus)?
- **Antal boligbygninger**: er der flere? Så er confidence medium + warning.
- **Arealer**: virker boligareal/bebygget areal realistiske?
- **Enheder**: matcher antal boligenheder forventningen?
- **Opslagsnøgle** (i diagnose): blev officielt husnummer-id brugt?
- **Resolved adresse**: matcher den input-adressen?

## Hvis BBR-matchet er forkert

1. Åbn **BBR-detaljer → Øvrige bygninger / Alle bygninger**.
2. Tryk **"Brug som primær bygning"** på den rigtige bygning (manuel override).
   - Overrider KUN visningen i appen – rå BBR-data ændres ikke.
   - Kan fjernes igen med **"Fjern manuel primær-bygning override"**.
3. Notér adressen + hvad der var forkert (fx "valgte garage som primær"), så
   heuristikken kan forbedres senere.

## Rapportér forkert match

Skriv: adresse, forventet primær bygning, hvad appen valgte, confidence,
warnings og `primaryBuildingId` fra diagnosen. (Ingen ejer-/personoplysninger.)
