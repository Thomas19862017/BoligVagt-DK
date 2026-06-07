// BBR-routes (backend, STEP 11) – offentlige ejendomsdata.
//
// POST /api/bbr/lookup-by-address
//   Body: { dreamHomeId?, officialAddressId?, streetName?, houseNumber?,
//           postalCode?, city?, municipality? }
//   Returnerer altid venlig JSON: { status, message?, data? } – crasher aldrig.

import { Router } from 'express';

import { lookupBbrByAddress, testDatafordelerBbrBygning } from '../services/bbrService';
import { asyncHandler } from '../utils/asyncHandler';

export const bbrRoutes = Router();

// GET /api/bbr/test
//   Test-kald mod den RIGTIGE Datafordeler BBRPublic-tjeneste (server-side).
//   Returnerer rå JSON fra Datafordeler ved success. Credentials ligger KUN i
//   backendens .env og sendes/logges aldrig til appen.
bbrRoutes.get(
  '/test',
  asyncHandler(async (_req, res) => {
    const result = await testDatafordelerBbrBygning();
    if (result.ok && result.data !== undefined) {
      // Rå JSON fra Datafordeler.
      res.json(result.data);
      return;
    }
    // Ikke konfigureret (503) eller fejl fra Datafordeler (502) – venlig JSON.
    res.status(result.configured ? 502 : 503).json({
      ok: false,
      configured: result.configured,
      httpStatus: result.httpStatus,
      url: result.url,
      message: result.message,
    });
  }),
);

bbrRoutes.post(
  '/lookup-by-address',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const result = await lookupBbrByAddress({
      dreamHomeId: body.dreamHomeId,
      officialAddressId: body.officialAddressId,
      husnummerId: body.husnummerId,
      streetName: body.streetName,
      houseNumber: body.houseNumber,
      postalCode: body.postalCode,
      city: body.city,
      municipality: body.municipality,
    });
    res.json(result);
  }),
);

// POST /api/bbr/diagnose-by-address
//   Som lookup, men returnerer eksplicit lookupTrace + confidence + warnings.
bbrRoutes.post(
  '/diagnose-by-address',
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const result = await lookupBbrByAddress({
      dreamHomeId: body.dreamHomeId,
      officialAddressId: body.officialAddressId,
      husnummerId: body.husnummerId,
      streetName: body.streetName,
      houseNumber: body.houseNumber,
      postalCode: body.postalCode,
      city: body.city,
      municipality: body.municipality,
    });
    res.json({
      status: result.status,
      message: result.message,
      confidence: result.data?.confidence ?? 'none',
      warnings: result.data?.warnings ?? [],
      lookupTrace: result.data?.lookupTrace,
      data: result.data,
    });
  }),
);
