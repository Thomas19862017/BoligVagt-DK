# BoligVagt DK – API-kontrakter (fremtidig backend)

> Forslag til REST-endpoints for en fremtidig backend. **Ikke implementeret.**
> Alle eksempler er retningsgivende. Auth via Bearer-token (fx Supabase JWT)
> medmindre andet er nævnt.

Fælles:
- Base-URL: `https://api.boligvagt.dk` (eksempel).
- Header: `Authorization: Bearer <token>` på alt undtagen `/auth/login`.
- Fejl: `{ "error": { "code": "...", "message": "..." } }`.

---

## Auth

### POST /auth/login
Formål: log ind (fx e-mail magic link / OAuth).
Request:
```json
{ "email": "bruger@eksempel.dk" }
```
Response:
```json
{ "status": "magic_link_sent" }
```
Noter: ingen token endnu; token udstedes efter verifikation.

### POST /auth/logout
Formål: invalidér session. Auth: ja.
Response: `{ "ok": true }`

### GET /me
Formål: hent indlogget bruger. Auth: ja.
Response:
```json
{ "id": "u_123", "email": "bruger@eksempel.dk", "displayName": "Thomas" }
```

---

## Dream homes

### GET /dream-homes
Formål: hent brugerens drømmehuse. Auth: ja.
Response:
```json
[{ "id": "dh_1", "displayName": "Huset i Sall", "streetName": "Skolevangsvej",
   "houseNumber": "190", "postalCode": "8450", "city": "Sall",
   "priority": "high", "active": true, "currentStatus": "for_sale" }]
```

### POST /dream-homes
Request:
```json
{ "streetName": "Skolevangsvej", "houseNumber": "190", "postalCode": "8450",
  "city": "Sall", "displayName": "Huset i Sall", "priority": "high" }
```
Response: oprettet drømmehus (som ovenfor). Auth: ja.

### PATCH /dream-homes/:id
Request (delvis):
```json
{ "active": false, "note": "På pause" }
```
Response: opdateret drømmehus. Auth: ja (kun eget).

### DELETE /dream-homes/:id
Response: `{ "ok": true }`. Auth: ja (kun eget).

---

## Saved searches

### GET /saved-searches
Response: liste af søgninger. Auth: ja.

### POST /saved-searches
Request:
```json
{ "name": "Villa i Randers", "area": "Randers", "postalCode": "8900",
  "maxPrice": 3000000, "propertyType": ["villa"] }
```
Response: oprettet søgning. Auth: ja.

### PATCH /saved-searches/:id
Request: delvise felter. Response: opdateret søgning. Auth: ja.

### DELETE /saved-searches/:id
Response: `{ "ok": true }`. Auth: ja.

---

## Matches

### GET /matches
Query: `?status=ny|aktiv|ikke_til_salg&dreamHomeId=...`
Response:
```json
[{ "id": "m_1", "listingId": "l_9", "isDreamHome": true, "dreamHomeId": "dh_1",
   "title": "Villa i Sall", "address": "Skolevangsvej 190, 8450 Sall",
   "price": 2795000, "score": 100, "status": "ny",
   "matchReason": "Præcis adresse matcher dit drømmehus" }]
```

### GET /matches/:id
Response: ét match (som ovenfor). Auth: ja.

### PATCH /matches/:id/read
Formål: markér match som set/læst.
Response: `{ "ok": true }`. Auth: ja.

### POST /manual-listings
Formål: brugerens manuelle registrering (svarer til appens "Registrér som til salg").
Request:
```json
{ "dreamHomeId": "dh_1", "url": "https://www.boligsiden.dk/...",
  "price": 2795000, "livingArea": 164, "source": "Manuel / Boligsiden" }
```
Response: oprettet match + opdateret drømmehus-status. Auth: ja.

---

## Notifications

### GET /notifications
Query: `?unread=true`
Response: liste af `notification_logs`. Auth: ja.

### PATCH /notifications/:id/read
Response: `{ "ok": true }`. Auth: ja.

### POST /notifications/mark-all-read
Response: `{ "ok": true, "updated": 12 }`. Auth: ja.

---

## Scan

### POST /scan/manual-run
Formål: trigger et scan for brugeren (svarer til "Kør testscan").
Response:
```json
{ "scanId": "s_1", "newMatchesCount": 1, "updatedMatchesCount": 3,
  "deactivatedMatchesCount": 0, "errors": [] }
```
Auth: ja. Noter: rigtig daglig scanning kører som cron uafhængigt af dette.

### GET /scan/history
Response: liste af `scan_runs`. Auth: ja.

### GET /sources
Response:
```json
[{ "id": "boligsiden", "name": "Boligsiden", "enabled": true, "mode": "live" }]
```
Auth: ja.

---

## Backup

### GET /export
Formål: hent alle brugerens data som backup-JSON.
Response: samme format som appens lokale backup (`{ version, appName, exportedAt, data }`).
Auth: ja.

### POST /import
Formål: importér backup til kontoen.
Request:
```json
{ "mode": "merge", "file": { "version": 1, "data": { } } }
```
Response: `{ "ok": true, "imported": { "dreamHomes": 5, "matches": 12 } }`.
Auth: ja. Noter: `mode` = `replace` | `merge` (samme idé som i appen).
