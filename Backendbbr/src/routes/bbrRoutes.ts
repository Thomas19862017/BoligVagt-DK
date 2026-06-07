// BBR-routes (backendbbr) – KUN ægte Datafordeler-opslag. Ingen mockdata.

import { Router } from 'express';

import { isDatafordelerConfigured } from '../config/env';
import {
  asArray,
  callBbrTest,
  callByHusnummer,
  fetchAddressAndGrund,
  mapBbrData,
} from '../services/datafordelerService';
import { asyncHandler } from '../utils/asyncHandler';

export const bbrRoutes = Router();

// GET /api/bbr/test
//   Live count-kald: /bygning?...&format=json&count=true&status=6
//   Returnerer rå JSON fra Datafordeler eller en tydelig fejl.
bbrRoutes.get(
  '/test',
  asyncHandler(async (_req, res) => {
    if (!isDatafordelerConfigured()) {
      res.status(503).json({
        ok: false,
        configured: false,
        message:
          'Datafordeler-tjenestebruger mangler. Sæt DATAFORDELER_USERNAME + DATAFORDELER_PASSWORD i backendbbr/.env.',
      });
      return;
    }
    const result = await callBbrTest();
    if (result.ok) {
      res.json(result.data); // rå JSON fra Datafordeler
      return;
    }
    res.status(502).json({
      ok: false,
      httpStatus: result.httpStatus,
      url: result.url,
      message: result.error,
      data: result.data,
    });
  }),
);

// GET /api/bbr/by-husnummer/:husnummerId
//   Henter bygning + enhed + grund LIVE for et husnummer-id.
//   Returnerer både rawData og mappedData. Ingen falske fallback-tal.
bbrRoutes.get(
  '/by-husnummer/:husnummerId',
  asyncHandler(async (req, res) => {
    const husnummerId = String(req.params.husnummerId ?? '').trim();
    if (!husnummerId) {
      res.status(400).json({ ok: false, message: 'Mangler husnummer-id i stien.' });
      return;
    }
    if (!isDatafordelerConfigured()) {
      res.status(503).json({
        ok: false,
        configured: false,
        message:
          'Datafordeler-tjenestebruger mangler. Sæt DATAFORDELER_USERNAME + DATAFORDELER_PASSWORD i backendbbr/.env.',
      });
      return;
    }

    const { bygning, enhed, grund } = await callByHusnummer(husnummerId);
    // Resolved adresse + grundareal fra DAWA (BBR's grund-entity har ikke areal).
    const { grund: grundInfo, resolved } = await fetchAddressAndGrund(husnummerId);

    const errors: string[] = [];
    if (!bygning.ok) errors.push(bygning.error ?? 'Bygning kunne ikke hentes.');
    if (!enhed.ok) errors.push(enhed.error ?? 'Enhed kunne ikke hentes.');

    const bygninger = bygning.ok ? asArray(bygning.data) : [];
    const enheder = enhed.ok ? asArray(enhed.data) : [];

    const mappedData = mapBbrData(bygninger, enheder, grundInfo);

    // Hvis selve bygnings-opslaget fejlede, er det en reel fejl (502).
    const httpStatus = bygning.ok ? 200 : 502;

    res.status(httpStatus).json({
      ok: bygning.ok,
      husnummerId,
      source: 'datafordeler-bbrpublic',
      fetchedAt: new Date().toISOString(),
      resolvedAddress: resolved,
      endpoints: {
        bygning: bygning.url,
        enhed: enhed.url,
        grund: grund.url,
      },
      httpStatus: {
        bygning: bygning.httpStatus,
        enhed: enhed.httpStatus,
        grund: grund.httpStatus,
      },
      errors,
      mappedData,
      rawData: {
        bygning: bygning.ok ? bygning.data : { error: bygning.error, data: bygning.data },
        enhed: enhed.ok ? enhed.data : { error: enhed.error, data: enhed.data },
        grund: grund.ok
          ? grund.data
          : {
              error: grund.error,
              note: 'Grundareal hentes typisk fra Matrikel/Jordstykke, ikke fra BBR Husnummer.',
              data: grund.data,
            },
      },
    });
  }),
);
