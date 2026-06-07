// Menu-fanen: samlet indgang til app-indstillinger, data og system.
// Linker til de eksisterende skærme (intet er fjernet).

import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';

export function MenuScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { settings, unreadNotifications } = useApp();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.section}>App</Text>
        <Button
          title="Indstillinger"
          variant="secondary"
          onPress={() => navigation.navigate('Settings')}
        />
        <Button
          title={
            unreadNotifications > 0
              ? `Notifikationer (${unreadNotifications} ulæst)`
              : 'Notifikationer'
          }
          variant="secondary"
          onPress={() => navigation.navigate('Notifications')}
        />
        <Button
          title="Backup / import"
          variant="secondary"
          onPress={() => navigation.navigate('Backup')}
        />
      </Card>

      <Card>
        <Text style={styles.section}>Data</Text>
        <Button
          title="Boligsøgninger"
          variant="secondary"
          onPress={() => navigation.navigate('SavedSearches')}
        />
        <Button
          title="Manuel annonce-import"
          variant="secondary"
          onPress={() => navigation.navigate('ManualListing')}
        />
        <Text style={styles.hint}>
          Datakilder, scan-scenarier og testværktøjer ligger under Indstillinger.
        </Text>
      </Card>

      <Card>
        <Text style={styles.section}>System</Text>
        <Text style={styles.hint}>
          Backend / sync, BBR-status, auto-hent af ejendomsdata og "Om appen /
          begrænsninger" findes under Indstillinger.
        </Text>
        <Button
          title="Backend & BBR-status"
          variant="secondary"
          onPress={() => navigation.navigate('Settings')}
        />
        <Text style={styles.version}>App-version: {settings.appVersion}</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: spacing.sm },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
  version: { fontSize: 12, color: colors.textMuted, marginTop: spacing.sm },
});
