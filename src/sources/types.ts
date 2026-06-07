// Fælles interface for ALLE datakilder (mæglere/portaler).
//
// Tanken er, at hver kilde (John Frandsen, Boliga, Home, EDC, Nybolig,
// Danbolig, Estate, LokalBolig osv.) implementerer det samme interface.
// Så kan appen behandle dem ens, og man kan slå dem til/fra enkeltvis.

import { PropertyListing, SourceMode } from '../types';

export interface DataSource {
  /** Unikt id, fx "mock" eller "johnfrandsen". */
  id: string;
  /** Pænt navn til visning, fx "John Frandsen". */
  name: string;
  /** Om kilden er slået til. Kan styres af brugeren (lokalt gemt). */
  enabled: boolean;
  /**
   * Hvordan kilden kører:
   *   "mock"     – returnerer testdata (prototype)
   *   "live"     – henter rigtige data (kommer i et senere step)
   *   "disabled" – slået helt fra
   */
  mode?: SourceMode;
  /**
   * Henter bolig-annoncer fra kilden.
   * I prototypen returnerer mock-kilderne testdata; rigtige live-kilder
   * implementeres senere.
   */
  fetchListings: () => Promise<PropertyListing[]>;
}

export type { SourceMode };
