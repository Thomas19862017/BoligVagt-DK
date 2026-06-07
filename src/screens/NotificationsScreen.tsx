// Notifikationshistorik (STEP 5).
// Viser appens notifikationer (nyeste først) med type, kanaler og status.
// Brugeren kan markere alt som læst og rydde historikken.

import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { colors, spacing } from '../components/theme';
import { useApp } from '../context/AppContext';
import { RootStackParamList } from '../navigation/types';
import {
  NOTIFICATION_TYPE_LABELS,
  NotificationLogItem,
  NotificationType,
} from '../types';
import { getNotificationChannelSummary } from '../services/notificationService';
import { formatDate } from '../utils/text';

type Props = NativeStackScreenProps<RootStackParamList, 'Notifications'>;

const typeColor: Record<NotificationType, string> = {
  dream_home_for_sale: colors.primary,
  search_match: colors.success,
  scan_completed: colors.inactive,
  system: colors.danger,
};

export function NotificationsScreen(_props: Props) {
  const { notificationLog, markNotificationRead, markAllNotificationsRead, clearNotifications } =
    useApp();

  const confirmClear = () => {
    Alert.alert('Ryd historik', 'Slet alle notifikationer fra historikken?', [
      { text: 'Annullér', style: 'cancel' },
      { text: 'Ryd', style: 'destructive', onPress: () => clearNotifications() },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.actions}>
        <Button
          title="Markér alle som læst"
          variant="secondary"
          style={styles.actionBtn}
          onPress={() => markAllNotificationsRead()}
        />
        <Button
          title="Ryd historik"
          variant="danger"
          style={styles.actionBtn}
          onPress={confirmClear}
        />
      </View>

      <FlatList
        data={notificationLog}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>Der er ingen notifikationer endnu.</Text>
        }
        renderItem={({ item }) => (
          <NotificationRow item={item} onPress={() => markNotificationRead(item.id)} />
        )}
      />
    </View>
  );
}

function NotificationRow({
  item,
  onPress,
}: {
  item: NotificationLogItem;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Card style={item.read ? undefined : styles.unreadCard}>
        <View style={styles.rowTop}>
          <View style={[styles.badge, { backgroundColor: typeColor[item.type] }]}>
            <Text style={styles.badgeText}>{NOTIFICATION_TYPE_LABELS[item.type]}</Text>
          </View>
          {!item.read ? <View style={styles.unreadDot} /> : null}
          <Text style={styles.date}>{formatDate(item.createdAt)}</Text>
        </View>

        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.message}>{item.message}</Text>
        <Text style={styles.channels}>
          Kanaler: {getNotificationChannelSummary(item.channels, item.channelResults)}
        </Text>
      </Card>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.md },
  actions: { flexDirection: 'row', marginBottom: spacing.sm },
  actionBtn: { flex: 1, marginHorizontal: spacing.xs },
  list: { paddingTop: spacing.sm, paddingBottom: spacing.lg },
  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.lg,
    fontSize: 15,
  },
  unreadCard: { borderColor: colors.primary, borderWidth: 2 },
  rowTop: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs },
  badge: { borderRadius: 8, paddingVertical: 2, paddingHorizontal: 8 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginLeft: spacing.sm,
  },
  date: { marginLeft: 'auto', fontSize: 12, color: colors.textMuted },
  title: { fontSize: 16, fontWeight: '700', color: colors.text },
  message: { fontSize: 14, color: colors.text, marginTop: 2 },
  channels: { fontSize: 12, color: colors.textMuted, marginTop: spacing.xs },
});
