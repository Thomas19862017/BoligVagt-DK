// Backup: eksportér og importér lokal appdata som JSON (STEP 6).
//
// Eksport: deles via systemets Del-ark (Share) ELLER kopieres manuelt fra
// tekstfeltet. Import: indsæt JSON, se et resume, og erstat de lokale data.
//
// Ingen nye dependencies – vi bruger React Natives indbyggede Share + TextInput.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { getBackupSummary, validateBackupData } from '../services/backupService';

type Props = NativeStackScreenProps<RootStackParamList, 'Backup'>;

export function BackupScreen(_props: Props) {
  const { exportBackupJson, importBackupJson } = useApp();
  const [exportJson, setExportJson] = useState('');
  const [importText, setImportText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setExportJson(await exportBackupJson());
      } catch {
        setExportJson('');
      }
    })();
  }, [exportBackupJson]);

  const shareExport = async () => {
    try {
      await Share.share({ message: exportJson });
    } catch (error) {
      console.warn('Kunne ikke dele backup:', error);
      Alert.alert('Kunne ikke dele', 'Du kan i stedet markere teksten og kopiere den manuelt.');
    }
  };

  const showSummary = () => {
    const res = validateBackupData(importText);
    if (!res.ok || !res.file) {
      Alert.alert('Ugyldig backup', res.error ?? 'Teksten kunne ikke læses som en backup.');
      return;
    }
    Alert.alert('Backup-resume', getBackupSummary(res.file));
  };

  const runImport = async (mode: 'replace' | 'merge') => {
    setBusy(true);
    try {
      const result = await importBackupJson(importText, mode);
      if (result.ok) {
        setImportText('');
        Alert.alert(
          'Importeret',
          mode === 'merge'
            ? 'Backup er flettet ind i dine data.'
            : 'Dine data er gendannet fra backup.',
        );
      } else {
        Alert.alert('Import fejlede', result.error ?? 'Ukendt fejl.');
      }
    } finally {
      setBusy(false);
    }
  };

  const doImport = (mode: 'replace' | 'merge') => {
    const res = validateBackupData(importText);
    if (!res.ok || !res.file) {
      Alert.alert('Ugyldig backup', res.error ?? 'Teksten kunne ikke læses som en backup.');
      return;
    }
    const intro =
      mode === 'merge'
        ? 'Flet tilføjer nye ting og opdaterer nyere – dine lokale data beholdes ellers.'
        : 'Erstat sletter dine nuværende data og indsætter backup\'en.';
    Alert.alert(
      mode === 'merge' ? 'Flet backup' : 'Erstat med backup',
      `${intro}\n\n${getBackupSummary(res.file)}\n\nFortsæt?`,
      [
        { text: 'Annullér', style: 'cancel' },
        {
          text: mode === 'merge' ? 'Flet' : 'Erstat',
          style: mode === 'merge' ? 'default' : 'destructive',
          onPress: () => runImport(mode),
        },
      ],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={styles.section}>Eksportér</Text>
        <Text style={styles.hint}>
          Del din backup, eller markér teksten herunder og kopiér den manuelt.
          Gem den et sikkert sted.
        </Text>
        <Button title="Del / eksportér backup" onPress={shareExport} />
        <TextInput
          style={styles.json}
          value={exportJson}
          editable={false}
          multiline
          selectTextOnFocus
        />
      </Card>

      <Card>
        <Text style={styles.section}>Importér</Text>
        <Text style={styles.hint}>
          Indsæt en tidligere eksporteret JSON-backup herunder. Forkert tekst
          giver en venlig fejl og ændrer ikke noget.
        </Text>
        <TextInput
          style={styles.json}
          value={importText}
          onChangeText={setImportText}
          multiline
          placeholder='{"version":1,"appName":"BoligVagt DK", ...}'
          placeholderTextColor={colors.inactive}
        />
        <Button title="Vis resume af backup" variant="secondary" onPress={showSummary} />
        <Button
          title="Flet med eksisterende data"
          onPress={() => doImport('merge')}
          loading={busy}
        />
        <Button
          title="Erstat alle data"
          variant="danger"
          onPress={() => doImport('replace')}
          loading={busy}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm },
  json: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: '#fff',
    padding: spacing.sm,
    minHeight: 120,
    maxHeight: 220,
    fontSize: 12,
    color: colors.text,
    textAlignVertical: 'top',
    marginVertical: spacing.sm,
  },
});
