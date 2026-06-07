// "Mine drømmehuse" – liste over gemte drømmehuse (konkrete adresser).
// STEP 5: søgefelt, statusfilter, sortering og seneste statusændring.

import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { openBoligsidenForAddress } from '../services/externalSearchService';
import {
  ASBEST_NOTE,
  bbrAgeText,
  bbrConfidence,
  bbrConfidenceShort,
  bbrHasAsbestos,
  bbrIsMock,
  bbrIsStale,
  bbrProviderLabel,
  bbrSecondaryCount,
  bbrShortSummary,
  bbrUiStatus,
  bbrWarnings,
} from '../utils/bbr';
import {
  DREAM_PRIORITY_LABELS,
  DreamHome,
  DreamHomeStatusHistoryItem,
  DreamStatus,
} from '../types';
import {
  addressVerificationLabel,
  dreamAddressLine,
  dreamChannelsLabel,
  dreamDisplayName,
  dreamPriority,
  dreamStatus,
  dreamStatusLabel,
  isAddressVerified,
} from '../utils/dreamHome';
import { formatDate, normalize } from '../utils/text';

const statusColor: Record<DreamStatus, string> = {
  for_sale: colors.success,
  possibly_for_sale: colors.primary,
  not_for_sale: colors.textMuted,
  inactive: colors.inactive,
};

type FilterKey = 'alle' | 'aktive' | 'til_salg' | 'ikke_til_salg' | 'hoj' | 'inaktive';
const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'alle', label: 'Alle' },
  { key: 'aktive', label: 'Aktive' },
  { key: 'til_salg', label: 'Til salg' },
  { key: 'ikke_til_salg', label: 'Ikke til salg' },
  { key: 'hoj', label: 'Høj prioritet' },
  { key: 'inaktive', label: 'Inaktive' },
];

type SortKey = 'prioritet' | 'senest_match' | 'senest_oprettet' | 'adresse';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'prioritet', label: 'Prioritet' },
  { key: 'senest_match', label: 'Senest match' },
  { key: 'senest_oprettet', label: 'Senest oprettet' },
  { key: 'adresse', label: 'Adresse' },
];

const priorityRank: Record<string, number> = { high: 3, normal: 2, low: 1 };

function passesFilter(home: DreamHome, filter: FilterKey): boolean {
  switch (filter) {
    case 'aktive':
      return home.active;
    case 'inaktive':
      return !home.active;
    case 'til_salg':
      return dreamStatus(home) === 'for_sale';
    case 'ikke_til_salg':
      return dreamStatus(home) === 'not_for_sale';
    case 'hoj':
      return dreamPriority(home) === 'high';
    case 'alle':
    default:
      return true;
  }
}

export function FollowedAddressesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    addresses,
    statusHistory,
    toggleAddressActive,
    deleteAddress,
    getPropertyPublicDataForDreamHome,
    fetchAndSaveBbrForDreamHome,
    updateAllBbr,
    bbrErrors,
  } = useApp();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('alle');
  const [sort, setSort] = useState<SortKey>('prioritet');
  const [bbrLoadingId, setBbrLoadingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkStatus, setBulkStatus] = useState('');

  const handleUpdateAllBbr = async (force: boolean) => {
    setBulkBusy(true);
    setBulkStatus('Starter…');
    try {
      const res = await updateAllBbr({
        force,
        onProgress: (done, total, current) => {
          setBulkStatus(`Opdaterer ${done} af ${total}… (${current})`);
        },
      });
      setBulkStatus('');
      if (!res.ok) {
        Alert.alert('Opdater ejendomsdata', res.errors[0] ?? 'Kunne ikke opdatere.');
        return;
      }
      Alert.alert(
        'Ejendomsdata opdateret',
        `${res.updated} opdateret, ${res.skipped} sprunget over, ${res.failed} fejl.` +
          (res.errors.length > 0 ? `\n\n${res.errors.slice(0, 5).join('\n')}` : ''),
      );
    } finally {
      setBulkBusy(false);
      setBulkStatus('');
    }
  };

  // Seneste statusændring pr. drømmehus (statusHistory er nyeste først).
  const latestStatusById = useMemo(() => {
    const map = new Map<string, DreamHomeStatusHistoryItem>();
    for (const item of statusHistory) {
      if (!map.has(item.dreamHomeId)) map.set(item.dreamHomeId, item);
    }
    return map;
  }, [statusHistory]);

  const visible = useMemo(() => {
    const q = normalize(query);
    const filtered = addresses.filter((a) => {
      if (!passesFilter(a, filter)) return false;
      if (!q) return true;
      const haystack = normalize(
        `${a.displayName ?? ''} ${a.street} ${a.houseNumber} ${a.postalCode} ${a.city}`,
      );
      return haystack.includes(q);
    });
    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sort) {
        case 'senest_match':
          return (b.lastMatchedAt ?? '').localeCompare(a.lastMatchedAt ?? '');
        case 'senest_oprettet':
          return (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
        case 'adresse':
          return dreamAddressLine(a).localeCompare(dreamAddressLine(b), 'da');
        case 'prioritet':
        default:
          return priorityRank[dreamPriority(b)] - priorityRank[dreamPriority(a)];
      }
    });
    return sorted;
  }, [addresses, query, filter, sort]);

  const confirmDelete = (item: DreamHome) => {
    Alert.alert('Slet drømmehus', `Slet "${dreamDisplayName(item)}"?`, [
      { text: 'Annullér', style: 'cancel' },
      { text: 'Slet', style: 'destructive', onPress: () => deleteAddress(item.id) },
    ]);
  };

  // "Hent/opdater ejendomsdata" (BBR). Kører via backend (mock eller live).
  const handleFetchBbr = async (item: DreamHome) => {
    setBbrLoadingId(item.id);
    try {
      const res = await fetchAndSaveBbrForDreamHome(item.id);
      if (res.ok && res.data) {
        const d = res.data;
        const kilde = bbrIsMock(d)
          ? '⚠️ KILDE: Prototype/mockdata'
          : '✓ KILDE: BBR fra Datafordeler (live)';
        Alert.alert(
          'Ejendomsdata hentet',
          `${d.addressLabel}\n${bbrShortSummary(d)}\nBygninger: ${d.buildings.length} · Enheder: ${d.units.length}\n${kilde}`,
        );
      } else if (res.status === 'not_configured') {
        Alert.alert(
          'Ejendomsdata',
          res.message ??
            'Live BBR kræver Datafordeler-konfiguration. Mockdata kan bruges i prototypen.',
        );
      } else {
        Alert.alert('Ejendomsdata', res.message ?? 'Kunne ikke hente ejendomsdata.');
      }
    } finally {
      setBbrLoadingId(null);
    }
  };

  return (
    <View style={styles.container}>
      <Button title="+ Tilføj drømmehus" onPress={() => navigation.navigate('AddressForm')} />
      <Button
        title="📍 Find nær mig"
        variant="secondary"
        onPress={() => navigation.navigate('FindNearMe')}
      />
      <View style={styles.actions}>
        <Button
          title={bulkBusy ? 'Opdaterer…' : 'Opdater manglende/forældede'}
          variant="secondary"
          style={styles.actionBtn}
          onPress={() => handleUpdateAllBbr(false)}
        />
        <Button
          title={bulkBusy ? 'Opdaterer…' : 'Tving alle'}
          variant="secondary"
          style={styles.actionBtn}
          onPress={() => handleUpdateAllBbr(true)}
        />
      </View>
      {bulkStatus ? <Text style={styles.bulkStatus}>{bulkStatus}</Text> : null}

      <Field label="" value={query} onChangeText={setQuery} placeholder="Søg i dine drømmehuse…" />

      <View style={styles.chips}>
        {FILTERS.map((f) => {
          const selected = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{f.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.chips}>
        <Text style={styles.sortLabel}>Sortér:</Text>
        {SORTS.map((s) => {
          const selected = sort === s.key;
          return (
            <TouchableOpacity
              key={s.key}
              onPress={() => setSort(s.key)}
              style={[styles.chipSmall, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{s.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {addresses.length === 0
              ? 'Du har ingen drømmehuse endnu. Tilføj en adresse eller brug Find hus nær mig.'
              : 'Ingen drømmehuse matcher din søgning/filter.'}
          </Text>
        }
        renderItem={({ item }) => {
          const status = dreamStatus(item);
          const lastChange = latestStatusById.get(item.id);
          const isExpanded = expandedId === item.id;
          return (
            <Card>
              <View style={styles.rowBetween}>
                <Text style={styles.title}>{dreamDisplayName(item)}</Text>
                <Switch value={item.active} onValueChange={() => toggleAddressActive(item.id)} />
              </View>
              <Text style={styles.sub}>{dreamAddressLine(item)}</Text>

              <Text
                style={[
                  styles.addressVerify,
                  { color: isAddressVerified(item) ? colors.success : colors.textMuted },
                ]}
              >
                {isAddressVerified(item) ? '✓ ' : '• '}
                {addressVerificationLabel(item)}
              </Text>

              <View style={[styles.badge, { backgroundColor: statusColor[status] }]}>
                <Text style={styles.badgeText}>{dreamStatusLabel(item)}</Text>
              </View>

              {/* STEP 11/12/13: Ejendomsdata / BBR med tydelig status + dataalder */}
              {(() => {
                const bbr = getPropertyPublicDataForDreamHome(item.id);
                const err = bbrErrors[item.id] ?? item.bbrLastErrorMessage;
                const status = bbrUiStatus(bbr, err);
                const loading = bbrLoadingId === item.id;
                return (
                  <View style={styles.bbrBox}>
                    <Text style={styles.bbrTitle}>Ejendomsdata</Text>

                    {bbr && status === 'live' ? (
                      <Text style={[styles.bbrStatus, { color: colors.success }]}>
                        ✓ Live BBR-data · {bbrAgeText(bbr.fetchedAt)}
                      </Text>
                    ) : null}
                    {bbr && status === 'mock' ? (
                      <Text style={[styles.bbrStatus, { color: '#b8860b' }]}>
                        ⚠️ Mockdata / testdata · {bbrAgeText(bbr.fetchedAt)}
                      </Text>
                    ) : null}
                    {!bbr && status === 'error' ? (
                      <Text style={[styles.bbrStatus, { color: colors.danger }]}>
                        Seneste BBR-opslag fejlede
                      </Text>
                    ) : null}

                    {bbr ? (
                      <>
                        <Text style={styles.bbrLine}>
                          {bbrShortSummary(bbr, item.primaryBuildingOverrideId)}
                        </Text>
                        {(() => {
                          const conf = bbrConfidence(bbr);
                          const warns = bbrWarnings(bbr);
                          if (!conf && warns.length === 0) return null;
                          const color =
                            conf === 'high'
                              ? colors.success
                              : conf === 'medium'
                                ? '#b8860b'
                                : colors.danger;
                          return (
                            <Text style={[styles.bbrStatus, { color }]}>
                              {bbrConfidenceShort(conf)}
                              {warns.length > 0 ? ` · ${warns.length} advarsel${warns.length > 1 ? 'er' : ''}` : ''}
                            </Text>
                          );
                        })()}
                        {item.primaryBuildingOverrideId ? (
                          <Text style={styles.bbrMeta}>Primær bygning er valgt manuelt.</Text>
                        ) : null}
                        {bbr.landParcels && typeof bbr.landParcels[0]?.area === 'number' ? (
                          <Text style={styles.bbrMeta}>
                            Grundareal: {bbr.landParcels[0].area} m²
                          </Text>
                        ) : null}
                        {bbrSecondaryCount(bbr, item.primaryBuildingOverrideId) > 0 ? (
                          <Text style={styles.bbrMeta}>
                            1 primær bolig +{' '}
                            {bbrSecondaryCount(bbr, item.primaryBuildingOverrideId)} øvrig bygning
                            {bbrSecondaryCount(bbr, item.primaryBuildingOverrideId) > 1 ? 'er' : ''}{' '}
                            (fx garage/udhus)
                          </Text>
                        ) : null}
                        <Text style={styles.bbrMeta}>{bbrProviderLabel(bbr)}</Text>
                        {bbrIsStale(bbr.fetchedAt) ? (
                          <Text style={styles.bbrWarn}>
                            Data kan være forældet – opdater ejendomsdata.
                          </Text>
                        ) : null}
                        {bbrIsMock(bbr) ? (
                          <Text style={styles.bbrMock}>
                            Dette er gamle testdata. Tryk "Opdater" for at hente live-data.
                          </Text>
                        ) : null}
                        {err ? (
                          <Text style={styles.bbrWarn}>
                            Seneste opdatering fejlede, men tidligere data vises.
                          </Text>
                        ) : null}
                        {bbrHasAsbestos(bbr) ? (
                          <Text style={styles.bbrNote}>{ASBEST_NOTE}</Text>
                        ) : null}
                        <View style={styles.actions}>
                          <Button
                            title="Se ejendomsdata"
                            variant="secondary"
                            style={styles.actionBtn}
                            onPress={() =>
                              navigation.navigate('BbrDetails', { dreamHomeId: item.id })
                            }
                          />
                          <Button
                            title={loading ? 'Opdaterer…' : 'Opdater'}
                            variant="secondary"
                            style={styles.actionBtn}
                            onPress={() => handleFetchBbr(item)}
                          />
                        </View>
                      </>
                    ) : (
                      <>
                        <Text style={styles.bbrMeta}>
                          {status === 'error'
                            ? `Ejendomsdata kunne ikke hentes: ${err}`
                            : 'Ingen ejendomsdata hentet endnu.'}
                        </Text>
                        <Button
                          title={loading ? 'Henter…' : 'Hent ejendomsdata'}
                          variant="secondary"
                          onPress={() => handleFetchBbr(item)}
                        />
                      </>
                    )}
                  </View>
                );
              })()}

              <Button
                title={isExpanded ? 'Skjul handlinger ▴' : 'Flere handlinger ▾'}
                variant="secondary"
                onPress={() => setExpandedId(isExpanded ? null : item.id)}
              />

              {isExpanded ? (
                <View style={styles.moreBox}>
                  <Text style={styles.meta}>
                    Prioritet: {DREAM_PRIORITY_LABELS[dreamPriority(item)]} · Notifikationer:{' '}
                    {dreamChannelsLabel(item)}
                  </Text>
                  <Text style={styles.meta}>
                    Senest tjekket: {formatDate(item.lastCheckedAt)} · Senest match:{' '}
                    {formatDate(item.lastMatchedAt)}
                  </Text>
                  {lastChange ? (
                    <Text style={styles.statusChange}>
                      {lastChange.reason} ({formatDate(lastChange.createdAt)})
                    </Text>
                  ) : null}
                  {item.note ? <Text style={styles.note}>Note: {item.note}</Text> : null}

                  <Button
                    title="Rediger / notifikationer"
                    variant="secondary"
                    onPress={() => navigation.navigate('AddressForm', { addressId: item.id })}
                  />
                  <Button
                    title="Åbn på Boligsiden"
                    variant="secondary"
                    onPress={() => openBoligsidenForAddress(item)}
                  />
                  <Button
                    title="Registrér som til salg"
                    variant="secondary"
                    onPress={() => navigation.navigate('ManualListing', { dreamHomeId: item.id })}
                  />
                  <Button title="Slet" variant="danger" onPress={() => confirmDelete(item)} />
                </View>
              ) : null}
            </Card>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  list: { paddingTop: spacing.sm, paddingBottom: spacing.lg },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.lg,
    fontSize: 15,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: spacing.xs },
  addressVerify: { fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
  sortLabel: { fontSize: 13, color: colors.textMuted, marginRight: spacing.sm },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipSmall: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13 },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, flex: 1 },
  sub: { fontSize: 15, color: colors.text, marginTop: spacing.xs },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 12,
    paddingVertical: 3,
    paddingHorizontal: 10,
    marginTop: spacing.sm,
  },
  badgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  meta: { fontSize: 13, color: colors.textMuted, marginTop: spacing.xs },
  statusChange: { fontSize: 13, color: colors.primary, fontWeight: '600', marginTop: spacing.xs },
  note: { fontSize: 13, color: colors.text, marginTop: spacing.xs },
  actions: { flexDirection: 'row', marginTop: spacing.sm },
  actionBtn: { flex: 1, marginHorizontal: spacing.xs },
  bbrBox: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bbrTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  bbrStatus: { fontSize: 13, fontWeight: '700', marginTop: spacing.xs },
  bbrLine: { fontSize: 14, color: colors.text, marginTop: spacing.xs },
  bbrMeta: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  bbrMock: { fontSize: 12, color: '#b8860b', fontWeight: '600', marginTop: 2 },
  bbrWarn: { fontSize: 12, color: colors.danger, marginTop: 2 },
  bbrNote: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs, fontStyle: 'italic' },
  bulkStatus: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs },
  moreBox: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
