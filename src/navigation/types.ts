// Navigations-typer.
//
// STEP: Bundmenu (bottom tabs) som hovednavigation + en root-stack til
// detalje-/modal-skærme ovenpå. Tab-fanerne er de 5 hovedindgange; alle øvrige
// skærme (formular, detaljer, indstillinger mv.) åbnes i root-stacken.

import { NavigatorScreenParams } from '@react-navigation/native';

/** De 5 bundfaner. */
export type TabParamList = {
  Hjem: undefined;
  Drømmehuse: undefined;
  Find: undefined;
  Matches: undefined;
  Menu: undefined;
};

/** Root-stack: bundmenuen + detalje-/sekundære skærme. */
export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<TabParamList> | undefined;
  AddressForm: { addressId?: string } | undefined;
  SavedSearches: undefined;
  SearchForm: { searchId?: string } | undefined;
  Settings: undefined;
  Notifications: undefined;
  ManualListing: { dreamHomeId?: string } | undefined;
  Backup: undefined;
  BbrDetails: { dreamHomeId: string };
  FindNearMe: undefined;
};
