// Adresse-routes (backend, STEP 10).
//
// GET  /api/address/suggestions?q=...
// GET  /api/address/details/:id
// POST /api/address/validate
//
// Netværksfejl mod adressetjenesten -> venlig 502 (ingen crash).
// Dårligt input -> 400.

import { Router } from 'express';

import {
  AddressServiceError,
  getAddressDetails,
  reverseGeocodeNearby,
  searchAddressSuggestions,
  validateAddress,
} from '../services/addressLiveService';

export const addressRoutes = Router();

function isServiceError(err: unknown): boolean {
  return err instanceof AddressServiceError;
}

addressRoutes.get('/suggestions', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.status(400).json({ error: true, message: 'Brug ?q= med mindst 2 tegn.' });
    return;
  }
  try {
    const suggestions = await searchAddressSuggestions(q);
    res.json(suggestions);
  } catch (err) {
    if (isServiceError(err)) {
      res.status(502).json({ error: true, message: 'Adressetjenesten kunne ikke nås. Prøv igen senere.' });
      return;
    }
    res.status(500).json({ error: true, message: 'Uventet fejl ved adresseopslag.' });
  }
});

// GET /api/address/reverse?lat=...&lng=...&radius=50
// Find nærliggende officielle adresser ud fra GPS-position ("Find nær mig").
addressRoutes.get('/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const hasRadius = req.query.radius !== undefined;
  const radius = hasRadius ? Number(req.query.radius) : 50;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: true, message: 'Brug ?lat= og ?lng= med gyldige koordinater.' });
    return;
  }
  if (hasRadius && (!Number.isFinite(radius) || radius <= 0)) {
    res.status(400).json({ error: true, message: 'radius skal være et positivt tal (meter).' });
    return;
  }

  try {
    const result = await reverseGeocodeNearby(lat, lng, radius);
    res.json(result);
  } catch (err) {
    if (isServiceError(err)) {
      res.status(502).json({ error: true, message: 'Adressetjenesten kunne ikke nås. Prøv igen senere.' });
      return;
    }
    res.status(500).json({ error: true, message: 'Uventet fejl ved reverse-opslag.' });
  }
});

addressRoutes.get('/details/:id', async (req, res) => {
  try {
    const details = await getAddressDetails(req.params.id);
    if (!details) {
      res.status(404).json({ error: true, message: 'Adressen blev ikke fundet.' });
      return;
    }
    res.json(details);
  } catch (err) {
    if (isServiceError(err)) {
      res.status(502).json({ error: true, message: 'Adressetjenesten kunne ikke nås. Prøv igen senere.' });
      return;
    }
    res.status(500).json({ error: true, message: 'Uventet fejl ved adresseopslag.' });
  }
});

addressRoutes.post('/validate', async (req, res) => {
  const body = req.body ?? {};
  const query = String(body.query ?? '').trim();
  const streetName = String(body.streetName ?? '').trim();
  const houseNumber = String(body.houseNumber ?? '').trim();
  // Postnummer/by er IKKE påkrævet. Vi kræver enten en fritekst-query
  // eller mindst vejnavn + husnummer.
  if (!query && (!streetName || !houseNumber)) {
    res.status(400).json({
      error: true,
      message: 'Angiv "query" (fritekst) eller mindst streetName + houseNumber.',
    });
    return;
  }
  try {
    const result = await validateAddress({
      query: query || undefined,
      streetName,
      houseNumber,
      postalCode: body.postalCode,
      city: body.city,
    });
    res.json(result);
  } catch (err) {
    if (isServiceError(err)) {
      // 503: tjenesten er midlertidigt utilgængelig – appen falder tilbage til manuel.
      res.status(503).json({
        error: true,
        message: 'Adressetjenesten er midlertidigt utilgængelig. Du kan stadig gemme manuelt.',
      });
      return;
    }
    res.status(500).json({ error: true, message: 'Uventet fejl ved adressevalidering.' });
  }
});
