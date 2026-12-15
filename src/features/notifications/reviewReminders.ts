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

const BEFORE = 'before-';
const DAY_MS = 24 * 60 * 60 * 1000;

// Appointments far enough off to be reminded of a day ahead.
export function dayBefore(bookings: MyBooking[], now: number = Date.now()) {
  return bookings
    .filter((b) => b.status === 'confirmed')
    .map((b) => ({ id: BEFORE + b.id, at: Date.parse(b.startsAt) - DAY_MS, startsAt: b.startsAt, salon: b.salonName, staff: b.staffName }))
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

type Text = { title: string; body: string };

// Makes the scheduled reminders match the bookings: adds new ones, drops
// cancelled or reviewed ones. Does nothing until notifications are allowed.
export async function syncReminders(
  bookings: MyBooking[],
  review: (r: { salon: string; staff: string }) => Text,
  before: (r: { salon: string; staff: string; startsAt: string }) => Text,
) {
  if (!supported || !(await Notifications.getPermissionsAsync()).granted) return;
  const wanted = [
    ...reminders(bookings).map((r) => ({ ...r, content: review(r) })),
    ...dayBefore(bookings).map((r) => ({ ...r, content: before(r) })),
  ];
  const keep = new Set(wanted.map((r) => r.id));
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    const ours = n.identifier.startsWith(PREFIX) || n.identifier.startsWith(BEFORE);
    if (ours && !keep.has(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  // Scheduling under the same id replaces, so a moved appointment moves its reminder.
  for (const r of wanted) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: r.content,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at), channelId: 'default' },
    });
  }
}
