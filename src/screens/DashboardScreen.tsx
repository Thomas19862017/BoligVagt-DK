// Forside / Dashboard.
// Viser appnavn, beskrivelse, nøgletal, seneste scan og knapper til skærmene.

import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { getBackendEnabled } from '../config/backendRuntime';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import { dreamStatus } from '../utils/dreamHome';
import { formatDate } from '../utils/text';

export function DashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    addresses,
    lastScan,
    notificationLog,
    unreadNotifications,
    getPropertyPublicDataForDreamHome,
    runTestScan,
    scanning,
  } = useApp();
  const latestNotification = notificationLog[0];

  const dreamTotal = addresses.length;
  const dreamForSale = addresses.filter((a) => dreamStatus(a) === 'for_sale').length;
  const missingData = addresses.filter(
    (a) => a.active && !getPropertyPublicDataForDreamHome(a.id),
  ).length;
  const backendOn = getBackendEnabled();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.appName}>BoligVagt DK</Text>
      <Text style={styles.tagline}>
        Gem dine drømmehuse og få besked, hvis de kommer til salg.
      </Text>

      <View style={styles.statsRow}>
        <Stat label="Drømmehuse" value={dreamTotal} />
        <Stat label="Til salg" value={dreamForSale} highlight={dreamForSale > 0} />
        <Stat label="Mangler data" value={missingData} />
      </View>

      <Card>
        <Text style={styles.statusLine}>
          Sidste opdatering: {lastScan ? formatDate(lastScan.scannedAt) : 'aldrig'}
        </Text>
        <Text style={styles.statusLine}>
          Backend: {backendOn ? 'til' : 'fra'}
          {backendOn ? '' : ' – slå til i Indstillinger for adresseopslag, Find nær mig og BBR.'}
        </Text>
      </Card>

      <Card>
        <Text style={styles.cardTitle}>Kom i gang</Text>
        <Button title="📍 Find hus nær mig" onPress={() => navigation.navigate('FindNearMe')} />
        <Button
          title="+ Tilføj drømmehus"
          variant="secondary"
          onPress={() => navigation.navigate('AddressForm')}
        />
        <Button
          title="Opdater ejendomsdata"
          variant="secondary"
          onPress={() => navigation.navigate('MainTabs', { screen: 'Drømmehuse' })}
        />
        <Button title="Kør testscan" variant="secondary" onPress={() => runTestScan()} loading={scanning} />
      </Card>

      <Card>
        <View style={styles.notifHeader}>
          <Text style={styles.cardTitle}>Notifikationer</Text>
          {unreadNotifications > 0 ? (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadNotifications} ulæst</Text>
            </View>
          ) : null}
        </View>
        {latestNotification ? (
          <Text style={styles.scanLine} numberOfLines={2}>
            Seneste: {latestNotification.title} – {latestNotification.message}
          </Text>
        ) : (
          <Text style={styles.scanLine}>Ingen notifikationer endnu.</Text>
        )}
        <Button
          title="Se notifikationer"
          variant="secondary"
          onPress={() => navigation.navigate('Notifications')}
        />
      </Card>
    </ScrollView>
  );
}

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, highlight && styles.statValueHighlight]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.md },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  tagline: {
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    marginHorizontal: spacing.xs,
    alignItems: 'center',
  },
  statValue: { fontSize: 26, fontWeight: '800', color: colors.primary },
  statValueHighlight: { color: colors.success },
  statLabel: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  scanLine: { fontSize: 14, color: colors.text, marginBottom: 2 },
  statusLine: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  historyLine: { fontSize: 13, color: colors.textMuted, marginBottom: 2 },
  scanError: { fontSize: 13, color: colors.danger, marginTop: spacing.xs },
  notifHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  unreadBadge: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 2,
    paddingHorizontal: 10,
    marginBottom: spacing.sm,
  },
  unreadBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
