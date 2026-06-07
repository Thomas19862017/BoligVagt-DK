# BoligVagt DK – Sync-strategi (lokal → backend)

> Hvordan den nuværende **lokale** appdata senere kan synkroniseres til en
> backend. Intet af dette er bygget endnu – appen er local-first.

## I dag: local-first prototype

- Alle data ligger i AsyncStorage (via `storageService`/`dataRepository`).
- Ingen konto, ingen server. Appen virker offline.
- `dataRepository.getRepositoryMode()` returnerer altid `"local"`.

## Senere: user_id på alle brugerdata

- Når login findes, får hver række et `user_id` (se `DATABASE_SCHEMA.md`).
- Lokale data uden `user_id` knyttes til brugeren ved første login.

## Tidsstempler styrer sync

- Vi bruger allerede `createdAt`/`updatedAt` på drømmehuse og søgninger.
- Disse felter bruges til at afgøre, hvad der er nyest under sync.
- **Tilføj senere `deletedAt`** (soft delete), så sletninger også kan synkroniseres
  i stedet for at "forsvinde".

## Conflict resolution

- **Simpel start: newest `updatedAt` wins.**
  - Samme id, to versioner → den med nyeste `updatedAt` vinder.
  - Mangler `updatedAt` → behold lokal som standard (eller tilføj hvis id ikke findes).
- **Senere: manuel konflikt-håndtering** for vigtige felter (vis begge, lad
  brugeren vælge). Først relevant ved reel multi-device-brug.
- Appens **flet-import** (`mergeBackupData`) bruger allerede samme princip og er
  en god model for sync-merge.

## Migration ved første login

Når brugeren logger ind første gang og har lokale data:

> "Du har drømmehuse gemt lokalt. Vil du uploade dem til din konto?"

- **Ja** → upload lokale data (sæt `user_id`), merge på serveren.
- **Nej** → behold lokalt; spørg evt. igen senere.
- Efter upload: appen kan skifte `repositoryMode` til `"remote"` eller `"hybrid"`.

## Backup-import → backend

- I dag importerer backup til **lokal** storage (erstat/flet).
- Senere skal samme backup-fil kunne importeres til **backend** via `POST /import`
  (se `API_CONTRACTS.md`) med samme `replace`/`merge`-valg.

## Offline support (senere)

- `hybrid`-mode: skriv lokalt med det samme + kø ændringer til upload.
- Ved netværk: send køen op, hent ændringer ned, merge med "newest wins".
- Vis en simpel sync-status i UI (findes allerede som placeholder i Settings →
  "Backend / sync").

## Rækkefølge

1. Tilføj `user_id` + `deletedAt` til datamodellen.
2. Implementér `dataRepository` "remote" bag samme interface.
3. Upload-ved-login flow.
4. Baggrunds-sync + simpel "newest wins".
5. Evt. manuel konfliktløsning og fuld offline-kø.
