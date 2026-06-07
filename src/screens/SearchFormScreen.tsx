// Formular til at oprette/redigere en boligsøgning.
// Indeholder validering: max ikke under min for pris, m2 og byggeår.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { ALL_PROPERTY_TYPES, PROPERTY_TYPE_LABELS, PropertyType } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'SearchForm'>;

/** Hjælper: lav tekst om til tal eller undefined (tomt felt = ingen grænse). */
function toNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const n = Number(trimmed.replace(/\./g, ''));
  return isNaN(n) ? undefined : n;
}

export function SearchFormScreen({ navigation, route }: Props) {
  const { searches, addSearch, updateSearch } = useApp();
  const editing = searches.find((s) => s.id === route.params?.searchId);

  const [name, setName] = useState(editing?.name ?? '');
  const [area, setArea] = useState(editing?.area ?? '');
  const [postalCode, setPostalCode] = useState(editing?.postalCode ?? '');
  const [minPrice, setMinPrice] = useState(editing?.minPrice?.toString() ?? '');
  const [maxPrice, setMaxPrice] = useState(editing?.maxPrice?.toString() ?? '');
  const [minSize, setMinSize] = useState(editing?.minSize?.toString() ?? '');
  const [maxSize, setMaxSize] = useState(editing?.maxSize?.toString() ?? '');
  const [buildYearFrom, setBuildYearFrom] = useState(
    editing?.buildYearFrom?.toString() ?? '',
  );
  const [buildYearTo, setBuildYearTo] = useState(editing?.buildYearTo?.toString() ?? '');
  const [types, setTypes] = useState<PropertyType[]>(editing?.propertyTypes ?? []);
  const [active, setActive] = useState(editing?.active ?? true);

  const toggleType = (t: PropertyType) => {
    setTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    );
  };

  const onSave = async () => {
    if (!name.trim()) {
      Alert.alert('Manglende navn', 'Giv søgningen et navn.');
      return;
    }

    const nMinPrice = toNumber(minPrice);
    const nMaxPrice = toNumber(maxPrice);
    const nMinSize = toNumber(minSize);
    const nMaxSize = toNumber(maxSize);
    const nYearFrom = toNumber(buildYearFrom);
    const nYearTo = toNumber(buildYearTo);

    // Validering: max må ikke være lavere end min.
    if (nMinPrice !== undefined && nMaxPrice !== undefined && nMaxPrice < nMinPrice) {
      Alert.alert('Tjek pris', 'Max pris må ikke være lavere end min pris.');
      return;
    }
    if (nMinSize !== undefined && nMaxSize !== undefined && nMaxSize < nMinSize) {
      Alert.alert('Tjek m²', 'Max m² må ikke være lavere end min m².');
      return;
    }
    if (nYearFrom !== undefined && nYearTo !== undefined && nYearTo < nYearFrom) {
      Alert.alert('Tjek byggeår', 'Byggeår til må ikke være lavere end byggeår fra.');
      return;
    }

    const data = {
      name: name.trim(),
      area: area.trim(),
      postalCode: postalCode.trim(),
      minPrice: nMinPrice,
      maxPrice: nMaxPrice,
      minSize: nMinSize,
      maxSize: nMaxSize,
      buildYearFrom: nYearFrom,
      buildYearTo: nYearTo,
      propertyTypes: types,
      active,
    };

    if (editing) {
      await updateSearch(editing.id, data);
    } else {
      await addSearch(data);
    }
    navigation.goBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Field label="Navn på søgning *" value={name} onChangeText={setName} placeholder="fx Villa i Randers" />
      <Field label="Område / by" value={area} onChangeText={setArea} placeholder="fx Randers SØ" />
      <Field
        label="Postnummer"
        value={postalCode}
        onChangeText={setPostalCode}
        placeholder="fx 8960"
        keyboardType="number-pad"
      />

      <View style={styles.row}>
        <View style={styles.col}>
          <Field label="Min pris" value={minPrice} onChangeText={setMinPrice} placeholder="kr." keyboardType="number-pad" />
        </View>
        <View style={styles.col}>
          <Field label="Max pris" value={maxPrice} onChangeText={setMaxPrice} placeholder="kr." keyboardType="number-pad" />
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.col}>
          <Field label="Min m²" value={minSize} onChangeText={setMinSize} placeholder="m²" keyboardType="number-pad" />
        </View>
        <View style={styles.col}>
          <Field label="Max m²" value={maxSize} onChangeText={setMaxSize} placeholder="m²" keyboardType="number-pad" />
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.col}>
          <Field label="Byggeår fra" value={buildYearFrom} onChangeText={setBuildYearFrom} placeholder="fx 1950" keyboardType="number-pad" />
        </View>
        <View style={styles.col}>
          <Field label="Byggeår til" value={buildYearTo} onChangeText={setBuildYearTo} placeholder="fx 2020" keyboardType="number-pad" />
        </View>
      </View>

      <Text style={styles.label}>Boligtype (vælg en eller flere – ingen = alle)</Text>
      <View style={styles.chips}>
        {ALL_PROPERTY_TYPES.map((t) => {
          const selected = types.includes(t);
          return (
            <TouchableOpacity
              key={t}
              onPress={() => toggleType(t)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {PROPERTY_TYPE_LABELS[t]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Aktiv</Text>
        <Switch value={active} onValueChange={setActive} />
      </View>

      <Button title={editing ? 'Gem ændringer' : 'Gem søgning'} onPress={onSave} />
      <Button title="Annullér" variant="secondary" onPress={() => navigation.goBack()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  row: { flexDirection: 'row', marginHorizontal: -spacing.xs },
  col: { flex: 1, marginHorizontal: spacing.xs },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 14 },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  switchLabel: { fontSize: 16, fontWeight: '600', color: colors.text },
});
