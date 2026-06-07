// "Find drømmehus nær mig" (STEP 14 + perf/auto-BBR-opfølgning).
//
// Brugeren står tæt på et hus og trykker på knappen. Appen henter telefonens
// GPS-position (KUN ved tryk – ingen baggrundslokation/tracking) og spørger
// backenden om nærliggende officielle adresser (DAWA reverse/cirkel). Brugeren
// kan vælge en adresse og gemme den som drømmehus (verificeret). Efter gem
// hentes BBR/ejendomsdata automatisk (kan slås fra i Indstillinger).
//
// Performance:
//   * "Vis 5 mere" henter IKKE GPS/backend igen – øger kun visibleCount lokalt.
//   * Seneste GPS-position caches i 60 s (knap "Opdater placering" tvinger ny).
//   * Request-guard: nyt tryk ignoreres mens en søgning kører (ingen dobbeltkald).
//   * GPS-opslag har timeout + fallback til seneste kendte position (hænger ikke).
//
// VIGTIGT: Kun adressedata. Ingen salgsannoncer, ingen matrikel/skel-kort.
// TODO (senere step): kortvisning med pins, matrikel/grund/skel via Matriklen.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import React, { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { getBackendEnabled } from '../config/backendRuntime';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { BackendReverseSuggestion, reverseGeocodeNearby } from '../services/backendApiClient';

type Props = NativeStackScreenProps<RootStackParamList, 'FindNearMe'>;

type Phase = 'idle' | 'permission' | 'locating' | 'searching' | 'done' | 'empty' | 'error';
type BbrState = 'pending' | 'fetching' | 'done' | 'failed' | 'skipped';

interface SaveResult {
  label: string;
  dreamHomeId: string;
  bbr: BbrState;
  bbrMsg?: string;
}

const RADII = [25, 50, 100, 200];
const PAGE = 5;
const LOCATION_CACHE_MS = 60_000;
const GPS_TIMEOUT_MS = 8_000;

export function FindNearMeScreen({ navigation }: Props) {
  const { addAddress, autoFetchBbrForDreamHome } = useApp();

  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');
  const [radius, setRadius] = useState(50);
  const [suggestions, setSuggestions] = useState<BackendReverseSuggestion[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE);
  const [selected, setSelected] = useState<BackendReverseSuggestion | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<SaveResult | null>(null);

  // Request-guard + GPS-cache (refs – ingen re-render, ingen stale closure).
  const runningRef = useRef(false);
  const lastLocRef = useRef<{ lat: number; lng: number; at: number } | null>(null);

  const busy = phase === 'permission' || phase === 'locating' || phase === 'searching';
  const hasFreshLocation =
    !!lastLocRef.current && Date.now() - lastLocRef.current.at < LOCATION_CACHE_MS;

  /** Hent frisk GPS-position med timeout + fallback til seneste kendte. */
  const getFreshPosition = async (): Promise<{ lat: number; lng: number } | null> => {
    const currentP = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const timeoutP = new Promise<Location.LocationObject | null>((r) =>
      setTimeout(() => r(null), GPS_TIMEOUT_MS),
    );
    let pos: Location.LocationObject | null = null;
    try {
      pos = await Promise.race([currentP, timeoutP]);
    } catch {
      pos = null;
    }
    if (!pos) {
      try {
        pos = await Location.getLastKnownPositionAsync();
      } catch {
        pos = null;
      }
    }
    if (!pos) return null;
    const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    lastLocRef.current = { ...loc, at: Date.now() };
    return loc;
  };

  const findNearby = async (forceLocation = false) => {
    if (runningRef.current) return; // guard mod dobbeltkald
    if (!getBackendEnabled()) {
      Alert.alert(
        'Find nær mig',
        'Find nær mig kræver backend. Slå backend til i Indstillinger.',
      );
      return;
    }
    runningRef.current = true;
    setSelected(null);
    setSaveResult(null);
    setSuggestions([]);
    setVisibleCount(PAGE);
    try {
      // 1) Tilladelse
      setPhase('permission');
      setMessage('Beder om lokationstilladelse…');
      let perm: Location.LocationPermissionResponse;
      try {
        perm = await Location.requestForegroundPermissionsAsync();
      } catch {
        setPhase('error');
        setMessage('Kunne ikke spørge om lokationstilladelse.');
        return;
      }
      if (perm.status !== 'granted') {
        setPhase('error');
        setMessage(
          'Lokationstilladelse blev ikke givet. Du kan tilføje adressen manuelt under "Tilføj drømmehus".',
        );
        return;
      }

      // 2) Position (brug cache hvis frisk og ikke tvunget)
      const cached = lastLocRef.current;
      const useCache = !forceLocation && cached && Date.now() - cached.at < LOCATION_CACHE_MS;
      let loc: { lat: number; lng: number };
      if (useCache && cached) {
        loc = { lat: cached.lat, lng: cached.lng };
        setMessage('Bruger seneste placering…');
      } else {
        setPhase('locating');
        setMessage('Henter placering…');
        const fresh = await getFreshPosition();
        if (!fresh) {
          setPhase('error');
          setMessage(
            'Telefonen kunne ikke hente placering. Prøv igen, eller tilføj adressen manuelt.',
          );
          return;
        }
        loc = fresh;
      }

      // 3) Backend reverse-opslag
      setPhase('searching');
      setMessage('Finder adresser i nærheden…');
      const res = await reverseGeocodeNearby(loc.lat, loc.lng, radius);
      if (!res.ok || !res.data) {
        setPhase('error');
        setMessage(res.message || 'Backend svarer ikke. Tjek at backend kører på PC\'en.');
        return;
      }
      const list = [...(res.data.suggestions ?? [])].sort(
        (a, b) => a.distanceMeters - b.distanceMeters,
      );
      setSuggestions(list);
      setVisibleCount(PAGE);
      if (list.length === 0) {
        setPhase('empty');
        setMessage(
          radius < 200
            ? 'Ingen adresser fundet. Prøv en større radius (fx 100 eller 200 m).'
            : 'Ingen adresser fundet inden for radius. Stå tættere på huset og prøv igen.',
        );
      } else {
        setPhase('done');
        const tip = list.length < 3 && radius < 200 ? ' Prøv en større radius for flere.' : '';
        setMessage(`${list.length} adresse(r) fundet inden for ${radius} m.${tip}`);
      }
    } finally {
      runningRef.current = false;
    }
  };

  const saveAsDream = async (s: BackendReverseSuggestion) => {
    if (savingId) return;
    setSavingId(s.id);
    try {
      const now = new Date().toISOString();
      const id = await addAddress({
        street: s.streetName,
        houseNumber: s.houseNumber,
        postalCode: s.postalCode,
        city: s.city,
        active: true,
        origin: 'location_reverse',
        addressId: s.id,
        officialAddressId: s.id,
        husnummerId: s.id, // adgangsadresse-id = husnummer-id (springer DAWA over ved BBR)
        normalizedKey: s.normalizedKey,
        latitude: s.latitude,
        longitude: s.longitude,
        municipality: s.municipality,
        addressLine: s.label,
        notificationChannels: { app: true, email: false, sms: false },
        addressVerified: true,
        addressVerifiedAt: now,
        addressValidationConfidence: 'high',
      });
      // Huset er gemt – nu auto-hent BBR (blokerer ikke gemningen).
      setSaveResult({ label: s.label, dreamHomeId: id, bbr: 'fetching' });
      const r = await autoFetchBbrForDreamHome(id);
      setSaveResult((prev) => {
        if (!prev) return prev;
        if (r.ok && (r.status === 'done' || r.status === 'fresh')) {
          return { ...prev, bbr: 'done' };
        }
        if (!r.attempted) {
          return { ...prev, bbr: 'skipped', bbrMsg: r.message };
        }
        return { ...prev, bbr: 'failed', bbrMsg: r.message };
      });
    } finally {
      setSavingId(null);
    }
  };

  const bbrStatusText = (sr: SaveResult): string => {
    switch (sr.bbr) {
      case 'fetching':
        return 'Henter ejendomsdata…';
      case 'done':
        return '✓ Ejendomsdata hentet.';
      case 'skipped':
        return sr.bbrMsg ?? 'Ejendomsdata kan hentes senere.';
      case 'failed':
        return 'Huset er gemt. Ejendomsdata kunne ikke hentes – prøv "Opdater" senere.';
      default:
        return '';
    }
  };

  const reset = () => {
    setSaveResult(null);
    setSelected(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.title}>Find drømmehus nær mig</Text>
        <Text style={styles.help}>
          Stå tæt på huset og tryk på knappen. Appen finder nærliggende officielle
          adresser ud fra din position.
        </Text>
        <Text style={styles.privacy}>
          Din placering bruges kun, når du trykker på knappen. Appen tracker dig
          ikke i baggrunden.
        </Text>

        <Text style={styles.radiusLabel}>Radius:</Text>
        <View style={styles.chips}>
          {RADII.map((r) => {
            const sel = radius === r;
            return (
              <TouchableOpacity
                key={r}
                onPress={() => setRadius(r)}
                style={[styles.chip, sel && styles.chipSelected]}
              >
                <Text style={[styles.chipText, sel && styles.chipTextSelected]}>{r} m</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Button
          title={busy ? 'Søger…' : 'Find adresser nær mig'}
          onPress={() => findNearby(false)}
          loading={busy}
        />
        {hasFreshLocation && !busy ? (
          <Button title="Opdater placering" variant="secondary" onPress={() => findNearby(true)} />
        ) : null}
        {message ? <Text style={styles.status}>{message}</Text> : null}
      </Card>

      {saveResult ? (
        <Card>
          <Text style={styles.cardTitle}>Drømmehus gemt</Text>
          <Text style={styles.selLabel}>{saveResult.label}</Text>
          <Text style={styles.status}>{bbrStatusText(saveResult)}</Text>
          <Button
            title="Gå til Mine drømmehuse"
            onPress={() => navigation.navigate('MainTabs', { screen: 'Drømmehuse' })}
          />
          <Button title="Find et andet hus nær mig" variant="secondary" onPress={reset} />
        </Card>
      ) : null}

      {selected && !saveResult ? (
        <Card>
          <Text style={styles.cardTitle}>Valgt adresse</Text>
          <Text style={styles.selLabel}>{selected.label}</Text>
          <Text style={styles.meta}>Afstand: {selected.distanceMeters} m væk</Text>
          <Text style={styles.meta}>
            {selected.postalCode} {selected.city}
            {selected.supplementaryCity ? ` (${selected.supplementaryCity})` : ''}
          </Text>
          {selected.municipality ? (
            <Text style={styles.meta}>Kommunekode: {selected.municipality}</Text>
          ) : null}
          <Button
            title={savingId === selected.id ? 'Gemmer…' : 'Gem som drømmehus'}
            onPress={() => saveAsDream(selected)}
            loading={savingId === selected.id}
          />
        </Card>
      ) : null}

      {suggestions.length > 0 && !saveResult ? (
        <Card>
          <Text style={styles.cardTitle}>Nærliggende adresser (nærmeste først)</Text>
          {suggestions.slice(0, visibleCount).map((s, i) => {
            const isSel = selected?.id === s.id;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSelected(s)}
                style={[styles.suggestion, isSel && styles.suggestionSelected]}
              >
                <View style={styles.suggestionMain}>
                  <Text style={styles.suggestionLabel}>{s.label}</Text>
                  {i === 0 ? <Text style={styles.closest}>Tættest på dig</Text> : null}
                </View>
                <Text style={styles.suggestionDist}>{s.distanceMeters} m væk</Text>
              </TouchableOpacity>
            );
          })}
          <Text style={styles.shownCount}>
            Viser {Math.min(visibleCount, suggestions.length)} af {suggestions.length} adresser
          </Text>
          {visibleCount < suggestions.length ? (
            <Button
              title={`Vis ${Math.min(PAGE, suggestions.length - visibleCount)} mere`}
              variant="secondary"
              onPress={() => setVisibleCount((c) => c + PAGE)}
            />
          ) : null}
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  title: { fontSize: 20, fontWeight: '800', color: colors.text },
  help: { fontSize: 14, color: colors.text, marginTop: spacing.sm },
  privacy: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm, fontStyle: 'italic' },
  radiusLabel: { fontSize: 13, color: colors.textMuted, marginTop: spacing.md },
  chips: { flexDirection: 'row', marginTop: spacing.xs, marginBottom: spacing.sm },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: spacing.sm,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
  status: { fontSize: 13, color: colors.textMuted, marginTop: spacing.sm },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  selLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  suggestion: {
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  suggestionSelected: { backgroundColor: '#eef6ff' },
  suggestionMain: { flex: 1, paddingRight: spacing.sm },
  suggestionLabel: { fontSize: 14, color: colors.text },
  closest: { fontSize: 11, color: colors.success, fontWeight: '700', marginTop: 2 },
  suggestionDist: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  shownCount: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
});
