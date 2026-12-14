import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { MyBooking } from '../../api/booking';

// Reminders live on the phone: no server is needed to send them.
const PREFIX = 'review-';
const AFTER_MS = 60 * 60 * 1000;
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

// Which visits still want a "how was it?" reminder, and when.
export function reminders(bookings: MyBooking[], now: number = Date.now()) {
  return bookings
    .filter((b) => b.status === 'confirmed' && !b.reviewed && !!b.endsAt)
    .map((b) => ({ id: PREFIX + b.id, at: Date.parse(b.endsAt!) + AFTER_MS, salon: b.salonName, staff: b.staffName }))
    .filter((r) => r.at > now);
}

export async function askToNotify(): Promise<boolean> {
  if (!supported) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'bookiraj', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

// Makes the scheduled reminders match the bookings: adds new ones, drops
// cancelled or reviewed ones. Does nothing until notifications are allowed.
export async function syncReviewReminders(bookings: MyBooking[], text: (r: { salon: string; staff: string }) => { title: string; body: string }) {
  if (!supported || !(await Notifications.getPermissionsAsync()).granted) return;
  const wanted = reminders(bookings);
  const keep = new Set(wanted.map((r) => r.id));
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    if (n.identifier.startsWith(PREFIX) && !keep.has(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  for (const r of wanted) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: text(r),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'default' },
    });
  }
}
