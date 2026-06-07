// Manuel registrering af en bolig fundet til salg / manuel annonce-import.
//
// VIGTIGT: Appen henter og parser IKKE annonce-URL'en automatisk. Den gemmer
// KUN det brugeren selv indtaster. Dette er manuel brugerregistrering, ikke
// scraping.
//
// Skærmen bruges to steder:
//  * fra et drømmehus-kort ("Registrér som til salg") – med forvalgt drømmehus
//  * fra Indstillinger ("Indsæt annonce-link") – brugeren vælger evt. drømmehus

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import {
  ALL_PROPERTY_TYPES,
  PROPERTY_TYPE_LABELS,
  PropertyType,
} from '../types';
import { dreamAddressLine, dreamDisplayName } from '../utils/dreamHome';

type Props = NativeStackScreenProps<RootStackParamList, 'ManualListing'>;

const SOURCES = ['Manuel / Boligsiden', 'Boligsiden', 'Mægler', 'Andet'];

function toNumber(value: string): number | undefined {
  const t = value.trim();
  if (!t) return undefined;
  const n = Number(t.replace(/\./g, '').replace(/\s/g, ''));
  return isNaN(n) ? undefined : n;
}

export function ManualListingScreen({ navigation, route }: Props) {
  const { addresses, registerManualMatch } = useApp();
  const preselectedId = route.params?.dreamHomeId;
  const preselected = addresses.find((a) => a.id === preselectedId);

  const [dreamHomeId, setDreamHomeId] = useState<string | undefined>(preselectedId);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [address, setAddress] = useState(preselected ? dreamAddressLine(preselected) : '');
  const [price, setPrice] = useState('');
  const [livingArea, setLivingArea] = useState('');
  const [landArea, setLandArea] = useState('');
  const [propertyType, setPropertyType] = useState<PropertyType>('villa');
  const [estateAgent, setEstateAgent] = useState('');
  const [sourceName, setSourceName] = useState(SOURCES[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    // URL valideres simpelt (kun hvis udfyldt).
    if (url.trim() && !/^https?:\/\//i.test(url.trim())) {
      Alert.alert('Tjek link', 'Linket skal starte med http:// eller https://');
      return;
    }
    // Skal enten knyttes til et drømmehus eller have en adresse.
    if (!dreamHomeId && !address.trim()) {
      Alert.alert('Mangler oplysninger', 'Vælg et drømmehus eller skriv en adresse.');
      return;
    }

    setSaving(true);
    try {
      await registerManualMatch({
        dreamHomeId,
        url: url.trim() || undefined,
        title: title.trim() || undefined,
        address: address.trim() || undefined,
        price: toNumber(price),
        livingArea: toNumber(livingArea),
        landArea: toNumber(landArea),
        propertyType,
        estateAgent: estateAgent.trim() || undefined,
        sourceName,
        note: note.trim() || undefined,
      });
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.note}>
        Du registrerer selv en bolig, du har fundet. Appen henter IKKE noget fra
        linket automatisk – kun det du skriver her gemmes.
      </Text>

      <Text style={styles.label}>Relateret drømmehus</Text>
      <View style={styles.homeList}>
        <SelectRow
          label="Ingen (kun annonce)"
          selected={!dreamHomeId}
          onPress={() => setDreamHomeId(undefined)}
        />
        {addresses.map((a) => (
          <SelectRow
            key={a.id}
            label={`${dreamDisplayName(a)} – ${dreamAddressLine(a)}`}
            selected={dreamHomeId === a.id}
            onPress={() => {
              setDreamHomeId(a.id);
              if (!address.trim()) setAddress(dreamAddressLine(a));
            }}
          />
        ))}
      </View>

      <Field label="Annonce-link (URL)" value={url} onChangeText={setUrl} placeholder="https://www.boligsiden.dk/…" />
      <Field label="Titel (valgfri)" value={title} onChangeText={setTitle} placeholder="fx Villa i Sall" />
      <Field label="Adresse" value={address} onChangeText={setAddress} placeholder="fx Skolevangsvej 190, 8450 Sall" />

      <View style={styles.row}>
        <View style={styles.col}>
          <Field label="Pris (kr.)" value={price} onChangeText={setPrice} placeholder="fx 2795000" keyboardType="number-pad" />
        </View>
        <View style={styles.col}>
          <Field label="Boligareal (m²)" value={livingArea} onChangeText={setLivingArea} placeholder="fx 164" keyboardType="number-pad" />
        </View>
      </View>
      <Field label="Grundareal (m², valgfri)" value={landArea} onChangeText={setLandArea} placeholder="fx 2480" keyboardType="number-pad" />

      <Text style={styles.label}>Boligtype</Text>
      <View style={styles.chips}>
        {ALL_PROPERTY_TYPES.map((t) => (
          <Chip
            key={t}
            label={PROPERTY_TYPE_LABELS[t]}
            selected={propertyType === t}
            onPress={() => setPropertyType(t)}
          />
        ))}
      </View>

      <Field label="Mægler (valgfri)" value={estateAgent} onChangeText={setEstateAgent} placeholder="fx home / EDC / danbolig" />

      <Text style={styles.label}>Kilde</Text>
      <View style={styles.chips}>
        {SOURCES.map((s) => (
          <Chip key={s} label={s} selected={sourceName === s} onPress={() => setSourceName(s)} />
        ))}
      </View>

      <Field label="Note (valgfri)" value={note} onChangeText={setNote} placeholder="fx ringet til mægler" multiline />

      <Button title="Registrér som til salg" onPress={onSave} loading={saving} />
      <Button title="Annullér" variant="secondary" onPress={() => navigation.goBack()} />
    </ScrollView>
  );
}

function SelectRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.selectRow, selected && styles.selectRowSelected]}>
      <Text style={[styles.selectText, selected && styles.selectTextSelected]} numberOfLines={1}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  note: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.md },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  homeList: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  selectRow: { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  selectRowSelected: { backgroundColor: '#eaf2ff' },
  selectText: { fontSize: 14, color: colors.text },
  selectTextSelected: { color: colors.primary, fontWeight: '600' },
  row: { flexDirection: 'row', marginHorizontal: -spacing.xs },
  col: { flex: 1, marginHorizontal: spacing.xs },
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
  chipText: { color: colors.text, fontSize: 13 },
  chipTextSelected: { color: '#fff', fontWeight: '600' },
});
