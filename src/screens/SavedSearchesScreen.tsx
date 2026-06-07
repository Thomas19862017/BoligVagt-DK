// Liste over gemte søgninger. Opret, redigér, slet og slå aktiv/inaktiv.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Alert, FlatList, StyleSheet, Switch, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { openBoligsidenForSearch } from '../services/externalSearchService';
import { PROPERTY_TYPE_LABELS, SavedSearch } from '../types';
import { formatPrice } from '../utils/text';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedSearches'>;

export function SavedSearchesScreen({ navigation }: Props) {
  const { searches, toggleSearchActive, deleteSearch } = useApp();

  const confirmDelete = (item: SavedSearch) => {
    Alert.alert('Slet søgning', `Slet "${item.name}"?`, [
      { text: 'Annullér', style: 'cancel' },
      { text: 'Slet', style: 'destructive', onPress: () => deleteSearch(item.id) },
    ]);
  };

  const describeTypes = (item: SavedSearch) =>
    item.propertyTypes.length === 0
      ? 'Alle boligtyper'
      : item.propertyTypes.map((t) => PROPERTY_TYPE_LABELS[t]).join(', ');

  const describePrice = (item: SavedSearch) => {
    if (item.minPrice === undefined && item.maxPrice === undefined) return 'Pris: ingen grænse';
    const min = item.minPrice !== undefined ? formatPrice(item.minPrice) : '0 kr.';
    const max = item.maxPrice !== undefined ? formatPrice(item.maxPrice) : 'ingen øvre';
    return `Pris: ${min} – ${max}`;
  };

  return (
    <View style={styles.container}>
      <Button
        title="+ Opret ny søgning"
        onPress={() => navigation.navigate('SearchForm')}
      />

      <FlatList
        data={searches}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Ingen søgninger endnu. Tryk på knappen for at oprette din første søgning.
          </Text>
        }
        renderItem={({ item }) => (
          <Card>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{item.name}</Text>
              <Switch value={item.active} onValueChange={() => toggleSearchActive(item.id)} />
            </View>
            <Text style={styles.sub}>
              Område: {item.area || '–'} {item.postalCode ? `(${item.postalCode})` : ''}
            </Text>
            <Text style={styles.sub}>{describePrice(item)}</Text>
            <Text style={styles.sub}>Type: {describeTypes(item)}</Text>
            <Text style={[styles.status, { color: item.active ? colors.success : colors.inactive }]}>
              {item.active ? 'Aktiv' : 'Inaktiv'}
            </Text>

            <Button
              title="Åbn på Boligsiden"
              variant="secondary"
              onPress={() => openBoligsidenForSearch(item)}
            />

            <View style={styles.actions}>
              <Button
                title="Redigér"
                variant="secondary"
                style={styles.actionBtn}
                onPress={() => navigation.navigate('SearchForm', { searchId: item.id })}
              />
              <Button
                title="Slet"
                variant="danger"
                style={styles.actionBtn}
                onPress={() => confirmDelete(item)}
              />
            </View>
          </Card>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  list: { paddingTop: spacing.md, paddingBottom: spacing.lg },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.lg,
    fontSize: 15,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, flex: 1 },
  sub: { fontSize: 14, color: colors.text, marginTop: spacing.xs },
  status: { fontSize: 13, fontWeight: '600', marginTop: spacing.xs },
  actions: { flexDirection: 'row', marginTop: spacing.sm },
  actionBtn: { flex: 1, marginHorizontal: spacing.xs },
});
