// Indstillinger. Notifikations-toggles, datakilder, OpenAI test-nøgle,
// app-version og nulstilling af lokal testdata. Alt gemmes lokalt.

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
import { Card } from '../components/Card';
import { Field } from '../components/Field';
import { colors, spacing } from '../components/theme';
import { normalizeBackendUrl, setBackendConfig } from '../config/backendRuntime';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { getAuthState } from '../services/authService';
import {
  BackendHealth,
  healthCheck,
  testBackendAddressLookup,
  testBbrDiagnose,
  testBbrLookup,
} from '../services/backendApiClient';
import { getSyncStatus, syncNowPlaceholder } from '../services/dataRepository';
import { ALL_SCAN_SCENARIOS, SCAN_SCENARIO_LABELS, ScanScenario } from '../types';
import { guessBackendBaseUrl } from '../utils/backendDiscovery';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

export function SettingsScreen({ navigation }: Props) {
  const {
    settings,
    updateSettings,
    resetAllData,
    sourceStates,
    setSourceEnabled,
    addresses,
    updateAllBbr,
  } = useApp();
  const [apiKey, setApiKey] = useState(settings.openAiApiKey);
  const [backendUrl, setBackendUrl] = useState(settings.backendBaseUrl ?? 'http://localhost:3001');
  const [bbrHealth, setBbrHealth] = useState<BackendHealth | null>(null);
  const [bbrBulkStatus, setBbrBulkStatus] = useState('');
  const scenario: ScanScenario = settings.scanScenario ?? 'normal';
  const auth = getAuthState();
  const sync = getSyncStatus();
  const backendEnabled = settings.backendEnabled ?? false;

  const setBackendEnabled = (value: boolean) => {
    const url = normalizeBackendUrl(backendUrl);
    setBackendConfig({ enabled: value, baseUrl: url });
    updateSettings({ backendEnabled: value, backendBaseUrl: url });
    if (url && url !== backendUrl) setBackendUrl(url);
  };

  const saveBackendUrl = () => {
    const url = normalizeBackendUrl(backendUrl);
    setBackendUrl(url);
    setBackendConfig({ baseUrl: url });
    updateSettings({ backendBaseUrl: url });
    Alert.alert('Gemt', `Backend-adresse gemt:\n${url}`);
  };

  /**
   * Anvend feltets URL FØR en test: normaliser, bloker localhost, gem + aktivér
   * og synkroniser runtime med det samme (så testen rammer netop denne adresse).
   * Returnerer den normaliserede URL, eller null hvis den ikke kan bruges.
   */
  const applyBackendField = (): string | null => {
    const url = normalizeBackendUrl(backendUrl);
    if (!url) {
      Alert.alert('Backend-adresse', 'Skriv en backend-adresse, fx http://192.168.0.33:3001.');
      return null;
    }
    if (/(localhost|127\.0\.0\.1)/i.test(url)) {
      Alert.alert(
        'Backend-adresse',
        'Adressen er "localhost" – men på en telefon er localhost telefonen selv.\n\nBrug PC\'ens IP, fx http://192.168.0.33:3001 (find med "ipconfig"). Telefon og PC skal være på samme WiFi.',
      );
      return null;
    }
    setBackendUrl(url);
    setBackendConfig({ enabled: true, baseUrl: url });
    updateSettings({ backendEnabled: true, backendBaseUrl: url });
    return url;
  };

  const findBackend = () => {
    const guess = guessBackendBaseUrl();
    if (guess) {
      setBackendUrl(guess);
      Alert.alert(
        'Foreslået backend',
        `${guess}\n\nTryk "Gem backend-adresse" eller "Brug foreslået backend" for at aktivere.`,
      );
    } else {
      Alert.alert(
        'Find backend',
        'Kunne ikke finde backend automatisk. Find PC\'ens IPv4 med "ipconfig" og skriv fx http://192.168.0.33:3001.',
      );
    }
  };

  const useSuggestedBackend = () => {
    const guess = guessBackendBaseUrl();
    if (guess) {
      setBackendUrl(guess);
      setBackendConfig({ enabled: true, baseUrl: guess });
      updateSettings({ backendEnabled: true, backendBaseUrl: guess });
      Alert.alert(
        'Backend aktiveret',
        `Bruger ${guess}.\nTryk "Test backend-forbindelse" for at bekræfte.`,
      );
    } else {
      Alert.alert(
        'Find backend',
        'Kunne ikke finde backend automatisk. Skriv PC-IP manuelt, fx http://192.168.0.33:3001.',
      );
    }
  };

  const testSync = async () => {
    const result = await syncNowPlaceholder();
    Alert.alert('Backend / sync', result.message);
  };

  const testBackend = async () => {
    const url = applyBackendField();
    if (!url) return;
    const result = await healthCheck();
    if (result.ok && result.data) {
      Alert.alert(
        'Backend forbundet ✓',
        `Forbundet til ${result.data.service} v${result.data.version}.\n${url}\n\nBackend er nu slået til.`,
      );
    } else {
      Alert.alert(
        'Backend ikke forbundet',
        `${result.message}\n\nTestede: ${url}\nTjek at backend kører (npm run dev), at adressen er PC'ens IP (ikke localhost), samme WiFi og firewall/port 3001. Prøv at åbne ${url}/health i telefonens browser.`,
      );
    }
  };

  const testBackendAddress = async () => {
    if (!applyBackendField()) return;
    const result = await testBackendAddressLookup();
    if (result.ok && result.data && result.data.length > 0) {
      Alert.alert(
        'Backend adresseopslag virker',
        `Fik ${result.data.length} forslag, fx:\n${result.data[0].label}`,
      );
    } else if (result.ok) {
      Alert.alert('Backend adresseopslag', 'Backend svarede, men gav ingen forslag.');
    } else {
      Alert.alert(
        'Backend adresseopslag fejlede',
        `Telefonen kan ikke nå backend. Tjek PC-IP, WiFi og firewall/port 3001.\n\n${result.message}`,
      );
    }
  };

  const refreshBbrStatus = async () => {
    if (!applyBackendField()) return;
    const res = await healthCheck();
    if (res.ok && res.data) {
      setBbrHealth(res.data);
    } else {
      Alert.alert('Ejendomsdata / BBR', res.message);
    }
  };

  const bbrStatusText = (): string => {
    if (!bbrHealth) return 'Tryk "Vis BBR-status" for at hente status fra backend.';
    if (!bbrHealth.bbrEnabled) return 'BBR er slået fra i backend.';
    const mode = bbrHealth.bbrMode ?? (bbrHealth.bbrUseMock ? 'mock' : 'live');
    const reach =
      bbrHealth.bbrBackendReachable === undefined
        ? ''
        : bbrHealth.bbrBackendReachable
          ? ' · backendbbr nås ✓'
          : ' · backendbbr kan IKKE nås (kører den på 3002?)';
    if (mode === 'live') return `Live BBR (via backendbbr)${reach}`;
    if (mode === 'mock') return 'Mockdata / prototype (BBR_USE_MOCK=true)';
    return 'BBR live slået fra';
  };

  const updateAllPropertyData = async (force: boolean) => {
    if (!applyBackendField()) return;
    setBbrBulkStatus('Starter…');
    const res = await updateAllBbr({
      force,
      onProgress: (done, total, current) => {
        setBbrBulkStatus(`Opdaterer ${done} af ${total}… (${current})`);
      },
    });
    setBbrBulkStatus('');
    if (!res.ok) {
      Alert.alert('Opdater ejendomsdata', res.errors[0] ?? 'Kunne ikke opdatere.');
      return;
    }
    Alert.alert(
      'Ejendomsdata opdateret',
      `${res.updated} opdateret, ${res.skipped} sprunget over, ${res.failed} fejl.` +
        (res.errors.length > 0 ? `\n\n${res.errors.slice(0, 5).join('\n')}` : ''),
    );
  };

  const testBbr = async () => {
    if (!applyBackendField()) return;
    const verified = addresses.find((a) => a.addressVerified) ?? addresses[0];
    const input = verified
      ? {
          dreamHomeId: verified.id,
          officialAddressId: verified.officialAddressId,
          streetName: verified.street,
          houseNumber: verified.houseNumber,
          postalCode: verified.postalCode,
          city: verified.city,
          municipality: verified.municipality,
        }
      : undefined;
    const res = await testBbrLookup(input);
    if (res.ok && res.data) {
      const body = res.data;
      if (body.status === 'available' && body.data) {
        const d = body.data;
        Alert.alert(
          'BBR-opslag virker',
          `${d.addressLabel}\nKilde: ${d.badge ?? d.provider}\nBygninger: ${d.buildings.length} · Enheder: ${d.units.length}` +
            (d.debug ? `\nboligareal: ${(d.debug as any).boligareal} · bebygget: ${(d.debug as any).bebyggetAreal}` : ''),
        );
      } else {
        Alert.alert('BBR-opslag', body.message ?? `Status: ${body.status}`);
      }
    } else {
      Alert.alert('BBR-opslag fejlede', res.message);
    }
  };

  const testDiagnose = async () => {
    if (!applyBackendField()) return;
    const verified = addresses.find((a) => a.addressVerified) ?? addresses[0];
    const input = verified
      ? {
          dreamHomeId: verified.id,
          officialAddressId: verified.officialAddressId,
          husnummerId: verified.husnummerId,
          streetName: verified.street,
          houseNumber: verified.houseNumber,
          postalCode: verified.postalCode,
          city: verified.city,
        }
      : undefined;
    const res = await testBbrDiagnose(input);
    if (res.ok && res.data) {
      const d = res.data;
      const t = d.lookupTrace;
      Alert.alert(
        'BBR-diagnose',
        `Sikkerhed: ${d.confidence ?? 'ukendt'}\n` +
          `Primær bygning: ${t?.primaryBuildingId ?? '–'}\n` +
          `Begrundelse: ${t?.primarySelectionReason ?? '–'}\n` +
          `Bygninger: ${t?.buildingsReturnedCount ?? '–'} (bolig: ${t?.residentialBuildingsCount ?? '–'})\n` +
          `Advarsler: ${(d.warnings ?? []).length > 0 ? '\n- ' + (d.warnings ?? []).join('\n- ') : 'ingen'}`,
      );
    } else {
      Alert.alert('BBR-diagnose fejlede', res.message);
    }
  };

  const setNotif = (key: 'push' | 'mail' | 'dailyDigest', value: boolean) => {
    updateSettings({ notifications: { ...settings.notifications, [key]: value } });
  };

  const saveApiKey = () => {
    updateSettings({ openAiApiKey: apiKey.trim() });
    Alert.alert('Gemt', 'OpenAI-nøglen er gemt lokalt (kun til privat test).');
  };

  const confirmReset = () => {
    Alert.alert(
      'Nulstil lokal testdata',
      'Dette sletter alle adresser, søgninger, matches, kilde-indstillinger og indstillinger på denne enhed. Kan ikke fortrydes.',
      [
        { text: 'Annullér', style: 'cancel' },
        {
          text: 'Nulstil',
          style: 'destructive',
          onPress: async () => {
            await resetAllData();
            setApiKey('');
            Alert.alert('Nulstillet', 'Al lokal testdata er slettet.');
          },
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.section}>Notifikationer</Text>
        <ToggleRow
          label="Push/lokal notifikation"
          value={settings.notifications.push}
          onChange={(v) => setNotif('push', v)}
        />
        <ToggleRow
          label="Mail-notifikationer"
          value={settings.notifications.mail}
          onChange={(v) => setNotif('mail', v)}
        />
        <ToggleRow
          label="Daglig opsamling"
          value={settings.notifications.dailyDigest}
          onChange={(v) => setNotif('dailyDigest', v)}
        />
        <Text style={styles.hint}>
          Når "Push/lokal notifikation" er slået til, forsøger appen at vise en
          lokal notifikation ved nye matches. Rigtig push (fra server) kræver
          senere development build/EAS + backend. Mail er stadig placeholder.
        </Text>
        <Button
          title="Notifikationshistorik"
          variant="secondary"
          onPress={() => navigation.navigate('Notifications')}
        />
      </Card>

      <Card>
        <Text style={styles.section}>Testværktøjer · Scan-scenarie</Text>
        <Text style={styles.hint}>
          Vælg hvilke testdata "Kør testscan" skal bruge, så du kan demonstrere
          forskellige situationer. Gemmes lokalt.
        </Text>
        <View style={styles.chips}>
          {ALL_SCAN_SCENARIOS.map((s) => {
            const selected = scenario === s;
            return (
              <TouchableOpacity
                key={s}
                onPress={() => updateSettings({ scanScenario: s })}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {SCAN_SCENARIO_LABELS[s]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.hint}>
          Aktivt scenarie: {SCAN_SCENARIO_LABELS[scenario]}. "Kildefejl" tester at
          appen håndterer fejl uden at crashe.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Datakilder</Text>
        {sourceStates.map((s) => (
          <View key={s.id} style={styles.toggleRow}>
            <View style={styles.sourceInfo}>
              <Text style={styles.row}>{s.name}</Text>
              <Text style={styles.sourceMode}>mode: {s.mode}</Text>
            </View>
            <Switch value={s.enabled} onValueChange={(v) => setSourceEnabled(s.id, v)} />
          </View>
        ))}
        <Text style={styles.hint}>
          Slå kilder til/fra. I prototypen leverer kilderne testdata (mode "mock").
          Rigtig live-hentning kræver senere lovlig/stabil adgang.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Backup</Text>
        <Text style={styles.hint}>
          Eksportér alle dine lokale data som JSON, eller importér en tidligere
          backup. Import kan enten erstatte eller flette med dine data.
        </Text>
        <Button
          title="Eksportér / importér data"
          variant="secondary"
          onPress={() => navigation.navigate('Backup')}
        />
      </Card>

      <Card>
        <Text style={styles.section}>Manuel import</Text>
        <Text style={styles.hint}>
          Fandt du en bolig på Boligsiden? Indsæt linket og oplysningerne manuelt.
          Appen henter intet automatisk – kun det du selv skriver gemmes.
        </Text>
        <Button
          title="Indsæt annonce-link"
          variant="secondary"
          onPress={() => navigation.navigate('ManualListing')}
        />
      </Card>

      <Card>
        <Text style={styles.section}>OpenAI API (kun privat test)</Text>
        <Field
          label="API-nøgle"
          value={apiKey}
          onChangeText={setApiKey}
          placeholder="sk-... (kan stå tom)"
        />
        <Button title="Gem nøgle" onPress={saveApiKey} />
        <Text style={styles.hint}>
          ⚠️ Kun til privat test. Nøglen gemmes lokalt og skal senere flyttes til
          en backend. Appen virker fint uden nøgle. AI bruges ikke aktivt endnu.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Konto</Text>
        <Text style={styles.row}>
          {auth.mode === 'guest' ? 'Du bruger appen lokalt uden login.' : 'Logget ind.'}
        </Text>
        <Text style={styles.hint}>
          Login og synkronisering mellem enheder kommer i en senere version med
          backend. Se docs/README_BACKEND_PLAN.md.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Backend / sync</Text>

        <ToggleRow label="Brug backend" value={backendEnabled} onChange={setBackendEnabled} />
        <Field
          label="Backend-adresse (PC'ens LAN-IP)"
          value={backendUrl}
          onChangeText={setBackendUrl}
          placeholder="http://192.168.0.33:3001"
        />
        <Button title="Find backend automatisk" variant="secondary" onPress={findBackend} />
        <Button title="Brug foreslået backend" onPress={useSuggestedBackend} />
        <Button title="Gem backend-adresse" variant="secondary" onPress={saveBackendUrl} />
        <Text style={styles.hint}>
          Skriv PC'ens IP, fx http://192.168.0.33:3001 (du behøver ikke skrive
          "http://" – det tilføjes selv). "localhost" virker IKKE på en telefon
          (det er telefonen selv). "Test backend-forbindelse" gemmer + aktiverer
          automatisk den adresse, den tester. Telefon og PC skal være på samme WiFi,
          og backend skal køre (npm run dev).
        </Text>

        <Button title="Test backend-forbindelse" variant="secondary" onPress={testBackend} />
        <Button title="Test backend adresseopslag" variant="secondary" onPress={testBackendAddress} />
        <Button title="Test sync" variant="secondary" onPress={testSync} />

        <Text style={styles.hint}>
          Når backend er slået til, går adresseopslag via backenden (anbefalet på
          telefon, da telefonen ofte ikke kan nå adressetjenesten direkte). Slås
          backend fra, prøver appen direkte opslag, og manuel indtastning virker
          altid. Status: {sync.backendConfigured ? 'database tilkoblet' : 'lokal prototype'}.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>Ejendomsdata / BBR</Text>
        <Text style={styles.hint}>
          BBR er offentlige ejendomsdata (bygninger, arealer, byggeår) – IKKE
          salgsstatus. Kræver backend. I prototypen bruges mockdata, så flowet kan
          testes uden en rigtig Datafordeler-nøgle. Live BBR kræver konfiguration i
          backend/.env (nøglen ligger kun i backenden).
        </Text>
        <Text style={styles.row}>
          Hovedbackend (3001): {bbrHealth ? 'online' : 'ukendt – tryk "Vis BBR-status"'}
        </Text>
        <Text style={styles.row}>
          BBR-backend (3002):{' '}
          {bbrHealth
            ? bbrHealth.bbrBackendReachable
              ? 'online'
              : 'OFFLINE (start backendbbr)'
            : 'ukendt'}
        </Text>
        <Text style={styles.row}>BBR-status: {bbrStatusText()}</Text>
        <ToggleRow
          label="Hent ejendomsdata automatisk når drømmehus gemmes"
          value={settings.autoFetchBbr ?? true}
          onChange={(v) => updateSettings({ autoFetchBbr: v })}
        />
        <Button title="Vis BBR-status" variant="secondary" onPress={refreshBbrStatus} />
        <Button title="Test BBR-opslag" variant="secondary" onPress={testBbr} />
        <Button title="Test BBR-diagnose" variant="secondary" onPress={testDiagnose} />
        <Button
          title="Opdater manglende/forældede"
          variant="secondary"
          onPress={() => updateAllPropertyData(false)}
        />
        <Button title="Tving opdatering af alle" onPress={() => updateAllPropertyData(true)} />
        {bbrBulkStatus ? <Text style={styles.hint}>{bbrBulkStatus}</Text> : null}
      </Card>

      <Card>
        <Text style={styles.section}>Om appen / begrænsninger</Text>
        <Text style={styles.row}>App-version: {settings.appVersion}</Text>
        <Text style={styles.hint}>
          Denne prototype bruger mockdata. Manuel import gemmer kun data du selv
          indtaster. Automatisk live-data kræver senere lovlig/stabil adgang.
          Mail/SMS/push er placeholder og sendes ikke rigtigt endnu.
        </Text>
      </Card>

      <Button title="Nulstil alle lokale data" variant="danger" onPress={confirmReset} />
    </ScrollView>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.row}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  section: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  row: { fontSize: 15, color: colors.text },
  sourceInfo: { flex: 1 },
  sourceMode: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm },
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
