// Viser fundne matches med status, kilde, mægler, begrundelse og datoer.
// STEP 3: filtre (Alle / Nye / Aktive / Ikke længere til salg / Boligsiden).

import React, { useState } from 'react';
import {
  FlatList,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { openBoligsidenForQuery } from '../services/externalSearchService';
import {
  LISTING_STATUS_LABELS,
  ListingStatus,
  PROPERTY_TYPE_LABELS,
  PropertyMatch,
} from '../types';
import { formatDate, formatPrice } from '../utils/text';

type Filter = 'alle' | ListingStatus | 'boligsiden' | 'dreamhome' | 'search';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'alle', label: 'Alle' },
  { key: 'dreamhome', label: 'Drømmehuse' },
  { key: 'search', label: 'Søgninger' },
  { key: 'ny', label: 'Nye' },
  { key: 'aktiv', label: 'Aktive' },
  { key: 'ikke_til_salg', label: 'Ikke til salg' },
  { key: 'boligsiden', label: 'Boligsiden' },
];

/** Afgør om et match hører til et givet filter. */
function matchesFilter(m: PropertyMatch, filter: Filter): boolean {
  if (filter === 'alle') return true;
  if (filter === 'boligsiden') return m.sourceId === 'boligsiden';
  if (filter === 'dreamhome') return m.isDreamHome === true;
  if (filter === 'search') return m.matchedType === 'search';
  return m.status === filter;
}

const statusColor: Record<ListingStatus, string> = {
  ny: colors.primary,
  aktiv: colors.success,
  ikke_til_salg: colors.inactive,
};

export function MatchesScreen() {
  const { matches } = useApp();
  const [filter, setFilter] = useState<Filter>('alle');

  const filtered = matches
    .filter((m) => matchesFilter(m, filter))
    // Drømmehus-matches vises øverst, derefter nyeste først.
    .sort((a, b) => {
      const dreamDiff = Number(!!b.isDreamHome) - Number(!!a.isDreamHome);
      if (dreamDiff !== 0) return dreamDiff;
      return b.foundAt.localeCompare(a.foundAt);
    });

  const countFor = (key: Filter) => matches.filter((m) => matchesFilter(m, key)).length;

  return (
    <View style={styles.container}>
      {/* Filter-knapper */}
      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const selected = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.filterChip, selected && styles.filterChipSelected]}
            >
              <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
                {f.label} ({countFor(f.key)})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Der er ingen matches endnu. Tilføj et drømmehus eller en søgning og kør "Kør testscan"
            på forsiden.
          </Text>
        }
        renderItem={({ item }) => <MatchCard item={item} />}
      />
    </View>
  );
}

function MatchCard({ item }: { item: PropertyMatch }) {
  return (
    <Card style={item.isDreamHome ? styles.dreamCard : undefined}>
      {item.isDreamHome ? (
        <View style={styles.dreamBanner}>
          <Text style={styles.dreamBannerText}>★ DRØMMEHUS</Text>
          {item.dreamHomeName ? (
            <Text style={styles.dreamBannerName}>{item.dreamHomeName}</Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.rowBetween}>
        <Text style={styles.title}>{item.title}</Text>
        <View style={[styles.badge, { backgroundColor: statusColor[item.status] }]}>
          <Text style={styles.badgeText}>{LISTING_STATUS_LABELS[item.status]}</Text>
        </View>
      </View>

      <Text style={styles.address}>{item.address}</Text>
      <Text style={styles.price}>{formatPrice(item.price)}</Text>
      {item.previousPrice !== undefined && item.previousPrice !== item.price ? (
        <Text style={styles.priceChange}>
          Pris ændret fra {formatPrice(item.previousPrice)} til {formatPrice(item.price)}
        </Text>
      ) : null}

      <Text style={styles.detail}>
        {PROPERTY_TYPE_LABELS[item.propertyType]} · {item.livingArea} m²
        {item.landArea ? ` · grund ${item.landArea} m²` : ''}
        {item.buildYear ? ` · opført ${item.buildYear}` : ''}
      </Text>

      {/* Match-begrundelse + score (STEP 2) */}
      <View style={styles.reasonRow}>
        <Text style={styles.reason}>
          {item.matchReason ?? item.matchedLabel}
        </Text>
        {typeof item.matchScore === 'number' ? (
          <Text style={styles.score}>{item.matchScore}%</Text>
        ) : null}
      </View>

      <Text style={styles.meta}>Kilde: {item.sourceName}</Text>
      {item.estateAgent ? (
        <Text style={styles.meta}>Mægler: {item.estateAgent}</Text>
      ) : null}
      <Text style={styles.meta}>Matchede på → {item.matchedLabel}</Text>
      <Text style={styles.meta}>
        Først fundet: {formatDate(item.foundAt)} · Sidst set: {formatDate(item.lastSeenAt)}
      </Text>

      <View style={styles.linkRow}>
        {item.url ? (
          <TouchableOpacity onPress={() => Linking.openURL(item.url)}>
            <Text style={styles.link}>Åbn annonce →</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={() => openBoligsidenForQuery(item.address)}>
          <Text style={styles.link}>Åbn på Boligsiden →</Text>
        </TouchableOpacity>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  filters: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.xs },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  filterChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 13, color: colors.text },
  filterTextSelected: { color: '#fff', fontWeight: '600' },
  list: { paddingBottom: spacing.lg },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.lg,
    fontSize: 15,
    paddingHorizontal: spacing.md,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1, marginRight: spacing.sm },
  badge: { borderRadius: 12, paddingVertical: 3, paddingHorizontal: 8 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  address: { fontSize: 15, color: colors.text, marginTop: spacing.xs },
  price: { fontSize: 16, fontWeight: '700', color: colors.primary, marginTop: spacing.xs },
  priceChange: { fontSize: 13, fontWeight: '600', color: colors.danger, marginTop: 2 },
  detail: { fontSize: 14, color: colors.text, marginTop: spacing.xs },
  reasonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginTop: spacing.sm,
  },
  reason: { fontSize: 13, color: colors.text, flex: 1, marginRight: spacing.sm },
  score: { fontSize: 13, fontWeight: '800', color: colors.primary },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginTop: spacing.sm,
  },
  link: { color: colors.primary, fontWeight: '600', marginTop: spacing.xs, marginRight: spacing.md },
  dreamCard: { borderColor: colors.primary, borderWidth: 2 },
  dreamBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: spacing.sm,
  },
  dreamBannerText: {
    color: '#fff',
    backgroundColor: colors.primary,
    fontWeight: '800',
    fontSize: 12,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
    overflow: 'hidden',
  },
  dreamBannerName: { color: colors.primary, fontWeight: '700', marginLeft: spacing.sm, fontSize: 13 },
});
