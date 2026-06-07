// BBR-detaljer (STEP 11) – fuld visning af offentlige ejendomsdata for ét
// drømmehus. Data er enten mock (prototype) eller live fra Datafordeleren.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import {
  area,
  bbrAgeText,
  bbrConfidence,
  bbrConfidenceLabel,
  bbrIsLive,
  bbrIsMock,
  bbrPrimaryBuilding,
  bbrProviderLabel,
  bbrSecondaryBuildings,
  bbrWarnings,
  mentionsAsbestos,
} from '../utils/bbr';
import { BbrBuilding } from '../types';
import { formatDate } from '../utils/text';

type Props = NativeStackScreenProps<RootStackParamList, 'BbrDetails'>;

export function BbrDetailsScreen({ route }: Props) {
  const { dreamHomeId } = route.params;
  const { getPropertyPublicDataForDreamHome, addresses, setPrimaryBuildingOverride } = useApp();
  const [showRaw, setShowRaw] = useState(false);
  const [showDiag, setShowDiag] = useState(false);
  const data = getPropertyPublicDataForDreamHome(dreamHomeId);
  const home = addresses.find((a) => a.id === dreamHomeId);
  const overrideId = home?.primaryBuildingOverrideId;

  if (!data) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>
          Ingen ejendomsdata hentet endnu. Gå tilbage og tryk "Hent ejendomsdata".
        </Text>
      </View>
    );
  }

  const primary = bbrPrimaryBuilding(data, overrideId);
  const secondaries = bbrSecondaryBuildings(data, overrideId);
  const confidence = bbrConfidence(data);
  const warnings = bbrWarnings(data);
  const trace = data.lookupTrace;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.title}>{data.addressLabel}</Text>
        {bbrIsMock(data) ? (
          <View style={styles.mockBadge}>
            <Text style={styles.badgeText}>⚠️ PROTOTYPE / MOCKDATA</Text>
          </View>
        ) : (
          <View style={styles.liveBadge}>
            <Text style={styles.badgeText}>✓ {bbrProviderLabel(data)}</Text>
          </View>
        )}
        <Text style={styles.meta}>Kilde: {bbrProviderLabel(data)}</Text>
        <Text style={styles.meta}>
          Hentet: {formatDate(data.fetchedAt)} ({bbrAgeText(data.fetchedAt)})
        </Text>
        {data.municipality ? (
          <Text style={styles.meta}>Kommunekode: {data.municipality}</Text>
        ) : null}
        {bbrIsLive(data) && data.debug ? (
          <Text style={styles.debug}>
            debug · husnummerId: {String((data.debug as any).husnummerId ?? '–')} · boligareal:{' '}
            {String((data.debug as any).boligareal ?? '–')} · bebygget:{' '}
            {String((data.debug as any).bebyggetAreal ?? '–')}
          </Text>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.section}>Det vigtigste</Text>
        {confidence ? (
          <Text
            style={[
              styles.confidence,
              {
                color:
                  confidence === 'high'
                    ? colors.success
                    : confidence === 'medium'
                      ? '#b8860b'
                      : colors.danger,
              },
            ]}
          >
            {bbrConfidenceLabel(confidence)}
          </Text>
        ) : null}
        {warnings.length > 0
          ? warnings.map((w, i) => (
              <Text key={i} style={styles.warning}>
                ⚠️ {w}
              </Text>
            ))
          : null}
        <Text style={styles.row}>Boligtype: {primary?.usageText ?? '–'}</Text>
        <Text style={styles.row}>Boligareal: {area(primary?.livingArea)}</Text>
        <Text style={styles.row}>Byggeår: {primary?.buildYear ?? '–'}</Text>
        <Text style={styles.row}>
          Grundareal:{' '}
          {data.landParcels && typeof data.landParcels[0]?.area === 'number'
            ? area(data.landParcels[0].area)
            : '–'}
        </Text>
        <Text style={styles.row}>Tag: {primary?.roofMaterial ?? '–'}</Text>
        <Text style={styles.row}>Varme: {primary?.heating ?? '–'}</Text>
        <Text style={styles.row}>
          Øvrige bygninger: {secondaries.length} · Enheder: {data.units.length}
        </Text>
      </Card>

      {primary ? (
        <Card>
          <Text style={styles.section}>Primær bygning (bolig)</Text>
          {overrideId ? (
            <Text style={styles.overrideNote}>Primær bygning er valgt manuelt.</Text>
          ) : null}
          <BuildingBlock b={primary} />
          {overrideId ? (
            <Button
              title="Fjern manuel primær-bygning override"
              variant="secondary"
              onPress={() => setPrimaryBuildingOverride(dreamHomeId, null)}
            />
          ) : null}
        </Card>
      ) : null}

      {secondaries.length > 0 ? (
        <Card>
          <Text style={styles.section}>Øvrige bygninger ({secondaries.length})</Text>
          <Text style={styles.meta}>
            Fx garage, carport eller udhus. Tæller ikke som ekstra bolig og indgår
            ikke i boligarealet.
          </Text>
          {secondaries.map((b, i) => (
            <View key={b.buildingId ?? i} style={styles.block}>
              <BuildingBlock b={b} index={i + 1} />
              {b.buildingId ? (
                <Button
                  title="Brug som primær bygning"
                  variant="secondary"
                  onPress={() => setPrimaryBuildingOverride(dreamHomeId, b.buildingId!)}
                />
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Text style={styles.section}>Enheder ({data.units.length})</Text>
        {data.units.length === 0 ? (
          <Text style={styles.meta}>Ingen enheder registreret.</Text>
        ) : (
          data.units.map((u, i) => (
            <View key={u.unitId ?? i} style={styles.block}>
              <Text style={styles.blockTitle}>
                Enhed {i + 1}
                {u.usageText ? ` · ${u.usageText}` : ''}
              </Text>
              <Text style={styles.row}>Boligareal: {area(u.livingArea)}</Text>
              {typeof u.rooms === 'number' ? (
                <Text style={styles.row}>Værelser: {u.rooms}</Text>
              ) : null}
              {typeof u.toiletCount === 'number' ? (
                <Text style={styles.row}>Toiletter: {u.toiletCount}</Text>
              ) : u.toilet ? (
                <Text style={styles.row}>Toilet: {u.toilet}</Text>
              ) : null}
              {typeof u.bathroomCount === 'number' ? (
                <Text style={styles.row}>Badeværelser: {u.bathroomCount}</Text>
              ) : u.bathroom ? (
                <Text style={styles.row}>Bad: {u.bathroom}</Text>
              ) : null}
            </View>
          ))
        )}
      </Card>

      <Card>
        <Text style={styles.section}>Grund / matrikel</Text>
        {data.landParcels && data.landParcels.length > 0 && typeof data.landParcels[0].area === 'number' ? (
          <>
            <Text style={styles.row}>Grundareal: {area(data.landParcels[0].area)}</Text>
            <Text style={styles.meta}>Kilde: DAWA jordstykke (registreret areal).</Text>
          </>
        ) : (
          <Text style={styles.meta}>
            Grundareal ikke tilgængeligt for adressen (intet jordstykke/matrikelareal
            fundet). Der vises ingen opdigtede tal.
          </Text>
        )}
      </Card>

      <Card>
        <Text style={styles.section}>BBR-diagnose</Text>
        <Button
          title={showDiag ? 'Skjul diagnose' : 'Vis diagnose'}
          variant="secondary"
          onPress={() => setShowDiag((v) => !v)}
        />
        {showDiag ? (
          trace ? (
            <View style={styles.block}>
              <Text style={styles.row}>Sikkerhed: {bbrConfidenceLabel(trace.confidence)}</Text>
              <Text style={styles.row}>Anvendt husnummer-id: {trace.usedHusnummerId ?? '–'}</Text>
              <Text style={styles.row}>Opslagsnøgle: {trace.usedBbrLookupKey ?? '–'}</Text>
              {trace.usedOfficialAddressId ? (
                <Text style={styles.row}>Officielt adresse-id: {trace.usedOfficialAddressId}</Text>
              ) : null}
              <Text style={styles.row}>Resolved adresse: {trace.resolvedAddressLabel ?? '–'}</Text>
              <Text style={styles.row}>Valgt primær bygning: {trace.primaryBuildingId ?? '–'}</Text>
              <Text style={styles.row}>Begrundelse: {trace.primarySelectionReason || '–'}</Text>
              <Text style={styles.row}>
                Bygninger returneret: {trace.buildingsReturnedCount} (heraf bolig:{' '}
                {trace.residentialBuildingsCount})
              </Text>
              <Text style={styles.row}>Enheder: {trace.unitsReturnedCount}</Text>
              <Text style={styles.row}>Grundareal-kilde: {trace.grundarealSource ?? '–'}</Text>
              {trace.warnings.length > 0 ? (
                trace.warnings.map((w, i) => (
                  <Text key={i} style={styles.warning}>
                    ⚠️ {w}
                  </Text>
                ))
              ) : (
                <Text style={styles.meta}>Ingen advarsler.</Text>
              )}
            </View>
          ) : (
            <Text style={styles.meta}>Ingen diagnose gemt for dette opslag.</Text>
          )
        ) : null}
      </Card>

      <Card>
        <Text style={styles.section}>Tekniske data (rådata)</Text>
        <Button
          title={showRaw ? 'Skjul rådata' : 'Vis rådata'}
          variant="secondary"
          onPress={() => setShowRaw((v) => !v)}
        />
        {showRaw ? (
          <Text style={styles.raw}>{JSON.stringify(data.raw ?? {}, null, 2)}</Text>
        ) : null}
      </Card>

      <Text style={styles.attribution}>{data.sourceAttribution}</Text>
      <Text style={styles.attribution}>
        BBR-data / offentlige grunddata. Prototypen kan bruge mockdata. BBR er ikke
        salgsstatus.
      </Text>
    </ScrollView>
  );
}

/** Viser detaljer for én bygning (primær eller øvrig). */
function BuildingBlock({ b, index }: { b: BbrBuilding; index?: number }) {
  const asbest = mentionsAsbestos(b.roofMaterial) || mentionsAsbestos(b.outerWallMaterial);
  return (
    <View>
      <Text style={styles.blockTitle}>
        {b.usageText ?? (b.usage ? `Anvendelse ${b.usage}` : `Bygning ${index ?? ''}`)}
      </Text>
      <Text style={styles.row}>Byggeår: {b.buildYear ?? '–'}</Text>
      {b.renovationYear ? (
        <Text style={styles.row}>Om-/tilbygningsår: {b.renovationYear}</Text>
      ) : null}
      <Text style={styles.row}>Boligareal: {area(b.livingArea)}</Text>
      <Text style={styles.row}>Bebygget areal: {area(b.buildingArea)}</Text>
      {b.totalArea ? (
        <Text style={styles.row}>Samlet bygningsareal: {area(b.totalArea)}</Text>
      ) : null}
      {typeof b.floors === 'number' ? (
        <Text style={styles.row}>Etager: {b.floors}</Text>
      ) : null}
      {b.outerWallMaterial ? (
        <Text style={styles.row}>Ydervæg: {b.outerWallMaterial}</Text>
      ) : null}
      {b.roofMaterial ? <Text style={styles.row}>Tagmateriale: {b.roofMaterial}</Text> : null}
      {b.heating ? <Text style={styles.row}>Opvarmning: {b.heating}</Text> : null}
      {asbest ? (
        <Text style={styles.asbestNote}>
          Dette er BBR's registrerede materiale og bør verificeres ved fysisk
          gennemgang, hvis oplysningen er vigtig.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  empty: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  emptyText: { textAlign: 'center', color: colors.textMuted, fontSize: 15 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: spacing.xs },
  block: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  blockTitle: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  row: { fontSize: 14, color: colors.text, marginTop: 2 },
  mockBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#b8860b',
    borderRadius: 10,
    paddingVertical: 2,
    paddingHorizontal: 8,
    marginTop: spacing.xs,
  },
  liveBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.success,
    borderRadius: 10,
    paddingVertical: 2,
    paddingHorizontal: 8,
    marginTop: spacing.xs,
  },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  debug: { fontSize: 11, color: colors.textMuted, marginTop: spacing.sm, fontFamily: 'monospace' },
  raw: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  asbestNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xs,
    fontStyle: 'italic',
  },
  confidence: { fontSize: 14, fontWeight: '700', marginBottom: spacing.xs },
  warning: { fontSize: 13, color: colors.danger, marginTop: 2 },
  overrideNote: { fontSize: 13, color: colors.primary, fontWeight: '600', marginBottom: spacing.xs },
  attribution: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.sm,
    fontStyle: 'italic',
  },
});
