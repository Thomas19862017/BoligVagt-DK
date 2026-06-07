// Formular til at tilføje/redigere et DRØMMEHUS.
//
// Adresse er kerneidéen, så øverst er der ÉT tydeligt søgefelt med forslag.
// Brugeren behøver IKKE kende postnummer/postby/perfekt stavning:
//   * forslag vises mens man skriver (autocomplete),
//   * stavefejl/manglende postnr håndteres via datavask/fuzzy,
//   * man kan vælge et forslag, som udfylder felterne og verificerer adressen,
//   * man kan altid skrive/gemme manuelt, hvis opslag fejler.
//
// Når backend er aktiveret (src/config/backend.ts) bruges backendens
// adressetjeneste; ellers bruges appens lokale DAWA-opslag som fallback.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { getBackendEnabled } from '../config/backendRuntime';
import { useApp } from '../context/AppContext';
import {
  LocalValidationResult,
  LookupStatus,
  lookupAddresses,
  validateAddressLocal,
} from '../services/addressLookupService';
import {
  BackendAddressSuggestion,
  BackendAddressValidation,
  searchAddressSuggestionsBackend,
  validateAddressBackend,
} from '../services/backendApiClient';
import { RootStackParamList } from '../navigation/types';
import {
  AddressConfidence,
  AddressOrigin,
  AddressSuggestion,
  DREAM_PRIORITY_LABELS,
  DreamPriority,
} from '../types';
import { dreamChannels } from '../utils/dreamHome';

type Props = NativeStackScreenProps<RootStackParamList, 'AddressForm'>;

interface SelectedMeta {
  addressId?: string;
  dawaId?: string;
  latitude?: number;
  longitude?: number;
  municipality?: string;
}

const PRIORITIES: DreamPriority[] = ['low', 'normal', 'high'];

/** Map et backend-forslag til appens AddressSuggestion. */
function mapBackendSuggestion(b: BackendAddressSuggestion): AddressSuggestion {
  return {
    id: b.id,
    label: b.label,
    street: b.streetName,
    houseNumber: b.houseNumber,
    postalCode: b.postalCode,
    city: b.city,
    municipality: b.municipality,
    supplementaryCity: b.supplementaryCity,
    latitude: b.latitude,
    longitude: b.longitude,
    confidence: b.confidence,
    source: b.source,
  };
}

/** Konvertér et backend-valideringssvar til samme form som det lokale. */
function fromBackendValidation(v: BackendAddressValidation): LocalValidationResult {
  return {
    valid: v.valid,
    confidence: v.confidence,
    normalizedAddress: v.normalizedAddress,
    suggestions: v.suggestions?.map(mapBackendSuggestion),
    message: v.message,
  };
}

export function AddressFormScreen({ navigation, route }: Props) {
  const { addresses, addAddress, updateAddress, autoFetchBbrForDreamHome } = useApp();
  const [saving, setSaving] = useState(false);
  const editing = addresses.find((a) => a.id === route.params?.addressId);
  const editingChannels = editing ? dreamChannels(editing) : undefined;

  // Adressefelter
  const [street, setStreet] = useState(editing?.street ?? '');
  const [houseNumber, setHouseNumber] = useState(editing?.houseNumber ?? '');
  const [postalCode, setPostalCode] = useState(editing?.postalCode ?? '');
  const [city, setCity] = useState(editing?.city ?? '');
  const [active, setActive] = useState(editing?.active ?? true);

  // Drømmehus-felter
  const [displayName, setDisplayName] = useState(editing?.displayName ?? '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [dreamReason, setDreamReason] = useState(editing?.dreamReason ?? '');
  const [priority, setPriority] = useState<DreamPriority>(editing?.priority ?? 'normal');
  const [appNotif, setAppNotif] = useState(editingChannels?.app ?? true);
  const [emailNotif, setEmailNotif] = useState(editingChannels?.email ?? false);
  const [smsNotif, setSmsNotif] = useState(editingChannels?.sms ?? false);
  const [notificationEmail, setNotificationEmail] = useState(editing?.notificationEmail ?? '');
  const [notificationPhone, setNotificationPhone] = useState(editing?.notificationPhone ?? '');

  const [origin, setOrigin] = useState<AddressOrigin>(editing?.origin ?? 'manual');
  const [meta, setMeta] = useState<SelectedMeta>({
    addressId: editing?.addressId,
    dawaId: editing?.dawaId,
    latitude: editing?.latitude,
    longitude: editing?.longitude,
    municipality: editing?.municipality,
  });

  // Adressevalidering
  const [verified, setVerified] = useState<boolean>(editing?.addressVerified ?? false);
  const [verifyConfidence, setVerifyConfidence] = useState<AddressConfidence | undefined>(
    editing?.addressValidationConfidence,
  );
  const [verifyMessage, setVerifyMessage] = useState<string>(editing?.addressValidationMessage ?? '');
  const [officialAddressId, setOfficialAddressId] = useState<string | undefined>(
    editing?.officialAddressId,
  );
  const [verifying, setVerifying] = useState(false);
  const [statusText, setStatusText] = useState('');

  // Søgefelt + forslag
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [touchedQuery, setTouchedQuery] = useState(false);

  // Hent forslag via backend (PRIMÆR i dev) ellers lokalt – med status.
  const fetchSuggestions = async (
    q: string,
  ): Promise<{ suggestions: AddressSuggestion[]; status: LookupStatus | 'backend_unavailable' }> => {
    if (getBackendEnabled()) {
      const res = await searchAddressSuggestionsBackend(q);
      if (res.ok && res.data) {
        const mapped = res.data.map(mapBackendSuggestion);
        return { suggestions: mapped, status: mapped.length > 0 ? 'ok' : 'empty' };
      }
      // Backend slået til men kunne ikke nås -> prøv lokalt; hvis det også
      // fejler, fortæl at det er backend/LAN, der svigter.
      const local = await lookupAddresses(q);
      if (local.suggestions.length > 0) return local;
      return { suggestions: [], status: 'backend_unavailable' };
    }
    return lookupAddresses(q);
  };

  const statusForLookup = (
    status: LookupStatus | 'backend_unavailable',
    count: number,
  ): string => {
    if (status === 'backend_unavailable') {
      return 'Telefonen kunne ikke nå backend. Tjek PC-IP, samme WiFi og firewall/port 3001 (Indstillinger → Backend). Du kan stadig skrive adressen manuelt.';
    }
    if (status === 'unavailable') {
      return getBackendEnabled()
        ? 'Adresseopslag utilgængeligt – tjek backend/WiFi. Du kan skrive adressen manuelt.'
        : 'Adresseopslag kunne ikke nås fra telefonen. Aktivér backend (Indstillinger → Backend) eller skriv adressen manuelt.';
    }
    return count > 0
      ? 'Forslag fundet – vælg den rigtige.'
      : 'Ingen sikre forslag – du kan skrive adressen manuelt.';
  };

  // Debounce: søg efter 350 ms og mindst 3 tegn.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    let alive = true;
    setSearching(true);
    setStatusText('Søger…');
    const timer = setTimeout(async () => {
      const { suggestions: results, status } = await fetchSuggestions(q);
      if (!alive) return;
      setSuggestions(results);
      setSearching(false);
      setStatusText(statusForLookup(status, results.length));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  // Manuel ændring -> tidligere verifikation er ikke længere gyldig.
  const clearVerification = () => {
    setVerified(false);
    setVerifyConfidence(undefined);
    setVerifyMessage('');
    setOfficialAddressId(undefined);
  };

  const markManual = () => {
    if (origin !== 'manual') {
      setOrigin('manual');
      setMeta({});
    }
    clearVerification();
  };

  const applyNormalized = (n: NonNullable<LocalValidationResult['normalizedAddress']>) => {
    setStreet(n.streetName || street);
    setHouseNumber(n.houseNumber || houseNumber);
    setPostalCode(n.postalCode || postalCode);
    setCity(n.city || city);
    setMeta({
      addressId: n.id,
      dawaId: n.id,
      latitude: n.latitude,
      longitude: n.longitude,
      municipality: n.municipality,
    });
    setOfficialAddressId(n.id);
    setOrigin('address_lookup');
    setVerified(true);
  };

  const onSelectSuggestion = (s: AddressSuggestion) => {
    setStreet(s.street);
    setHouseNumber(s.houseNumber);
    setPostalCode(s.postalCode);
    setCity(s.city);
    setOrigin('address_lookup');
    setMeta({
      addressId: s.id,
      dawaId: s.id,
      latitude: s.latitude,
      longitude: s.longitude,
      municipality: s.municipality,
    });
    setOfficialAddressId(s.id);
    setVerified(true);
    setVerifyConfidence(s.confidence ?? 'high');
    setVerifyMessage('Adresse verificeret (valgt fra adresseopslag).');
    setQuery(s.label);
    setSuggestions([]);
    setStatusText('Adresse valgt og verificeret.');
  };

  // Hurtig-gem: gem forslaget som drømmehus direkte (uden at udfylde resten af
  // formularen). Adressen er verificeret fra opslaget; auto-BBR kører bagefter.
  const quickSaveSuggestion = async (s: AddressSuggestion) => {
    if (saving) return;
    setSaving(true);
    try {
      const id = await addAddress({
        street: s.street,
        houseNumber: s.houseNumber,
        postalCode: s.postalCode,
        city: s.city,
        active: true,
        origin: 'address_lookup',
        addressId: s.id,
        dawaId: s.id,
        officialAddressId: s.id,
        latitude: s.latitude,
        longitude: s.longitude,
        municipality: s.municipality,
        addressLine: s.label,
        priority: 'normal',
        notificationChannels: { app: true, email: false, sms: false },
        addressVerified: true,
        addressVerifiedAt: new Date().toISOString(),
        addressValidationConfidence: s.confidence ?? 'high',
        addressValidationMessage: 'Adresse valgt fra adresseopslag (hurtig-gem).',
      });
      autoFetchBbrForDreamHome(id).catch(() => {});
      navigation.goBack();
    } catch {
      setSaving(false);
      Alert.alert('Kunne ikke gemme', 'Prøv igen.');
    }
  };

  const handleValidation = (v: LocalValidationResult) => {
    if (v.valid && v.normalizedAddress) {
      applyNormalized(v.normalizedAddress);
      setVerifyConfidence(v.confidence);
      setVerifyMessage('Adresse verificeret.');
      setSuggestions([]);
      setStatusText('Adresse verificeret.');
      return;
    }
    if (v.suggestions && v.suggestions.length > 0) {
      setSuggestions(v.suggestions);
      setVerified(false);
      setVerifyConfidence(v.confidence);
      setVerifyMessage(v.message ?? 'Flere mulige adresser – vælg én.');
      setStatusText('Flere mulige adresser – vælg én nedenfor.');
      return;
    }
    setVerified(false);
    setVerifyConfidence('none');
    const msg = v.message ?? 'Adressen kunne ikke verificeres – du kan stadig gemme manuelt.';
    setVerifyMessage(msg);
    setStatusText(msg);
  };

  const verifyAddress = async () => {
    if (!street.trim() && !houseNumber.trim() && !query.trim()) {
      Alert.alert('Mangler adresse', 'Søg en adresse eller udfyld vejnavn og husnummer først.');
      return;
    }
    setVerifying(true);
    setStatusText('Verificerer…');
    try {
      const input = {
        query: query.trim() || undefined,
        streetName: street.trim(),
        houseNumber: houseNumber.trim(),
        postalCode: postalCode.trim(),
        city: city.trim(),
      };
      if (getBackendEnabled()) {
        const res = await validateAddressBackend(input);
        if (res.ok && res.data) {
          handleValidation(fromBackendValidation(res.data));
          return;
        }
        setStatusText('Backend kunne ikke nås – prøver lokalt opslag…');
      }
      handleValidation(await validateAddressLocal(input));
    } finally {
      setVerifying(false);
    }
  };

  const onSave = async () => {
    if (!street.trim() || !houseNumber.trim() || !postalCode.trim() || !city.trim()) {
      Alert.alert('Manglende felter', 'Udfyld vejnavn, husnummer, postnummer og by.');
      return;
    }
    if (emailNotif) {
      if (!notificationEmail.trim()) {
        Alert.alert('Mangler mailadresse', 'Skriv en mailadresse, eller slå Mail fra.');
        return;
      }
      if (!notificationEmail.includes('@')) {
        Alert.alert('Ugyldig mailadresse', 'Mailadressen skal indeholde et @.');
        return;
      }
    }
    if (smsNotif) {
      const digits = notificationPhone.replace(/\D/g, '');
      if (!notificationPhone.trim()) {
        Alert.alert('Mangler telefonnummer', 'Skriv et telefonnummer, eller slå SMS fra.');
        return;
      }
      if (digits.length < 8) {
        Alert.alert('Tjek telefonnummer', 'Telefonnummeret skal være mindst 8 cifre.');
        return;
      }
    }

    const data = {
      street: street.trim(),
      houseNumber: houseNumber.trim(),
      postalCode: postalCode.trim(),
      city: city.trim(),
      active,
      displayName: displayName.trim() || undefined,
      note: note.trim() || undefined,
      dreamReason: dreamReason.trim() || undefined,
      priority,
      notificationChannels: { app: appNotif, email: emailNotif, sms: smsNotif },
      notificationEmail: notificationEmail.trim() || undefined,
      notificationPhone: notificationPhone.trim() || undefined,
      municipality: meta.municipality,
      origin,
      addressId: meta.addressId,
      dawaId: meta.dawaId,
      latitude: meta.latitude,
      longitude: meta.longitude,
      officialAddressId,
      addressVerified: verified,
      addressVerifiedAt: verified ? new Date().toISOString() : undefined,
      addressValidationConfidence: verifyConfidence,
      addressValidationMessage: verifyMessage || undefined,
    };

    if (saving) return; // undgå dobbeltklik
    setSaving(true);
    try {
      let id: string;
      if (editing) {
        await updateAddress(editing.id, data);
        id = editing.id;
      } else {
        id = await addAddress(data);
      }

      // Auto-hent BBR efter gem (blokerer ikke – kører i baggrunden og opdaterer
      // global state, så Mine drømmehuse viser Live BBR uden genstart).
      if (verified) {
        autoFetchBbrForDreamHome(id).catch(() => {});
        navigation.goBack();
      } else {
        Alert.alert(
          'Drømmehus gemt',
          'Adressen er manuel – ejendomsdata kan være mindre præcise. Du kan verificere adressen og hente ejendomsdata senere.',
          [{ text: 'OK', onPress: () => navigation.goBack() }],
        );
      }
    } catch {
      setSaving(false);
      Alert.alert('Kunne ikke gemme', 'Prøv igen.');
    }
  };

  const hasAddress = !!(
    street.trim() &&
    houseNumber.trim() &&
    postalCode.trim() &&
    city.trim()
  );

  useEffect(() => {
    navigation.setOptions({ title: editing ? 'Rediger drømmehus' : 'Tilføj drømmehus' });
  }, [editing, navigation]);

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      {/* Søgefelt – hovedflowet */}
      <Text style={styles.sectionTitle}>Søg adresse</Text>
      <Field
        label=""
        value={query}
        onChangeText={(t) => {
          setQuery(t);
          setTouchedQuery(true);
        }}
        placeholder="Fx Skolevangsvej 190, Sall"
      />
      {searching ? (
        <View style={styles.searchingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.searchingText}>Søger adresser…</Text>
        </View>
      ) : null}
      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          {suggestions.map((s) => (
            <View key={s.id} style={styles.suggestionRow}>
              <TouchableOpacity
                style={styles.suggestionMain}
                onPress={() => onSelectSuggestion(s)}
              >
                <Text style={styles.suggestionText}>{s.label}</Text>
                {s.source === 'datavask' ? (
                  <Text style={styles.suggestionMeta}>forslag (stavefejl/fuzzy)</Text>
                ) : null}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickSave}
                onPress={() => quickSaveSuggestion(s)}
                disabled={saving}
                accessibilityLabel="Gem dette hus som drømmehus"
              >
                <Text style={styles.quickSaveIcon}>✓</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}
      {statusText ? <Text style={styles.status}>{statusText}</Text> : null}

      {!editing ? (
        <>
          <View style={styles.divider} />
          {hasAddress ? (
            <>
              <Text style={styles.sectionTitle}>Valgt adresse</Text>
              <Text style={styles.selectedAddr}>
                {query || `${street} ${houseNumber}, ${postalCode} ${city}`}
              </Text>
              <Text style={styles.verifiedBadge}>
                ✓ Adresse verificeret{verifyConfidence ? ` (${verifyConfidence})` : ''}
              </Text>
              <Text style={styles.hint}>
                Tryk "Gem drømmehus" for at gemme. Kælenavn, note og notifikationer kan
                tilføjes bagefter via "Rediger / notifikationer".
              </Text>
            </>
          ) : (
            <Text style={styles.hint}>
              Søg en adresse ovenfor og vælg et forslag — eller tryk fluebenet ✓ for at
              gemme huset med det samme.
            </Text>
          )}
        </>
      ) : (
        <>
          <View style={styles.divider} />
          <Text style={styles.sectionTitle}>Adresse (kan rettes manuelt)</Text>
      <Field
        label="Vejnavn *"
        value={street}
        onChangeText={(t) => {
          setStreet(t);
          markManual();
        }}
        placeholder="fx Skolevangsvej"
      />
      <Field
        label="Husnummer *"
        value={houseNumber}
        onChangeText={(t) => {
          setHouseNumber(t);
          markManual();
        }}
        placeholder="fx 190"
      />
      <Field
        label="Postnummer *"
        value={postalCode}
        onChangeText={(t) => {
          setPostalCode(t);
          markManual();
        }}
        placeholder="fx 8450"
        keyboardType="number-pad"
      />
      <Field
        label="By *"
        value={city}
        onChangeText={(t) => {
          setCity(t);
          markManual();
        }}
        placeholder="fx Hammel"
      />

      <Button
        title={verifying ? 'Verificerer…' : 'Verificér adresse'}
        variant="secondary"
        onPress={verifyAddress}
        loading={verifying}
      />
      {verified ? (
        <Text style={styles.verifiedBadge}>
          ✓ Adresse verificeret{verifyConfidence ? ` (${verifyConfidence})` : ''}
        </Text>
      ) : verifyMessage ? (
        <Text style={styles.hint}>{verifyMessage}</Text>
      ) : (
        <Text style={styles.hint}>
          Søg ovenfor og vælg et forslag, eller udfyld felterne og tryk "Verificér
          adresse". Du kan altid gemme manuelt.
        </Text>
      )}

      <View style={styles.divider} />
      <Text style={styles.sectionTitle}>Om drømmehuset</Text>
      <Field
        label="Visningsnavn / kælenavn (valgfri)"
        value={displayName}
        onChangeText={setDisplayName}
        placeholder="fx Det røde hus ved skolen"
      />
      <Field
        label="Hvorfor er dette et drømmehus? (valgfri)"
        value={dreamReason}
        onChangeText={setDreamReason}
        placeholder="fx god beliggenhed tæt på skole"
        multiline
      />
      <Field
        label="Note (valgfri)"
        value={note}
        onChangeText={setNote}
        placeholder="fx hold ekstra øje til foråret"
        multiline
      />

      <Text style={styles.label}>Prioritet</Text>
      <View style={styles.chips}>
        {PRIORITIES.map((p) => {
          const selected = priority === p;
          return (
            <TouchableOpacity
              key={p}
              onPress={() => setPriority(p)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {DREAM_PRIORITY_LABELS[p]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.divider} />
      <Text style={styles.sectionTitle}>Notifikationer for dette hus</Text>
      <Text style={styles.hint}>
        Få besked, hvis netop dette hus kommer til salg. Mail og SMS er placeholder
        i prototypen og sendes ikke rigtigt endnu.
      </Text>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>App-notifikation</Text>
        <Switch value={appNotif} onValueChange={setAppNotif} />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Mail (placeholder)</Text>
        <Switch value={emailNotif} onValueChange={setEmailNotif} />
      </View>
      {emailNotif ? (
        <Field
          label="Mailadresse"
          value={notificationEmail}
          onChangeText={setNotificationEmail}
          placeholder="dig@eksempel.dk"
          keyboardType="email-address"
        />
      ) : null}
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>SMS (placeholder)</Text>
        <Switch value={smsNotif} onValueChange={setSmsNotif} />
      </View>
      {smsNotif ? (
        <Field
          label="Telefonnummer"
          value={notificationPhone}
          onChangeText={setNotificationPhone}
          placeholder="fx 12345678"
          keyboardType="phone-pad"
        />
      ) : null}

      <View style={styles.divider} />
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Aktiv (overvåg dette hus)</Text>
        <Switch value={active} onValueChange={setActive} />
      </View>
        </>
      )}

      <Button
        title={editing ? 'Gem ændringer' : 'Gem drømmehus'}
        onPress={onSave}
        loading={saving}
        disabled={!editing && !hasAddress}
      />
      <Button title="Annullér" variant="secondary" onPress={() => navigation.goBack()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: spacing.sm },
  searchingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  searchingText: { marginLeft: spacing.sm, color: colors.textMuted },
  suggestions: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: '#fff',
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  suggestionItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  suggestionMain: { flex: 1, paddingVertical: 12, paddingHorizontal: 12 },
  quickSave: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: colors.border,
  },
  quickSaveIcon: { fontSize: 22, color: colors.success, fontWeight: '800' },
  suggestionText: { fontSize: 15, color: colors.text },
  suggestionMeta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  selectedAddr: { fontSize: 16, fontWeight: '600', color: colors.text, marginBottom: spacing.xs },
  status: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.md },
  hint: { fontSize: 13, color: colors.textMuted, marginBottom: spacing.md, marginTop: spacing.xs },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  verifiedBadge: {
    color: colors.success,
    fontWeight: '700',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 16,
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
  switchLabel: { fontSize: 16, fontWeight: '600', color: colors.text, flex: 1, marginRight: spacing.sm },
});
