// Find-fanen: samlet indgang til at finde/tilføje boliger.

import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { RootStackParamList } from '../navigation/types';

export function FindHubScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={styles.title}>Find hus nær mig</Text>
        <Text style={styles.help}>
          Stå tæt på et hus, og find de nærmeste officielle adresser ud fra din placering.
        </Text>
        <Button title="📍 Find hus nær mig" onPress={() => navigation.navigate('FindNearMe')} />
      </Card>

      <Card>
        <Text style={styles.title}>Søg adresse</Text>
        <Text style={styles.help}>Skriv en adresse og gem den som drømmehus.</Text>
        <Button
          title="Søg / tilføj adresse"
          variant="secondary"
          onPress={() => navigation.navigate('AddressForm')}
        />
      </Card>

      <Card>
        <Text style={styles.title}>Opret boligsøgning</Text>
        <Text style={styles.help}>
          Gem en søgning på område, pris, størrelse og boligtype.
        </Text>
        <Button
          title="Boligsøgninger"
          variant="secondary"
          onPress={() => navigation.navigate('SavedSearches')}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Live adressedata fra officielle danske registre. Boligannoncer/salgsstatus er
          stadig testdata.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  help: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.sm },
  footer: { paddingHorizontal: spacing.sm, marginTop: spacing.sm },
  footerText: { fontSize: 12, color: colors.textMuted, fontStyle: 'italic' },
});
