import { useQuery } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { myBookings } from '../../api/booking';
import { useSession } from '../auth/useSession';
import { localTime } from '../../lib/time';
import { syncReminders } from './reviewReminders';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

// Keeps the reminders up to date with the client's bookings, and opens
// My bookings when one is tapped.
export function useReviewReminders() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useSession();
  const uid = session?.user.id;
  const { data } = useQuery({ queryKey: ['my-bookings', uid], queryFn: myBookings, enabled: !!uid });

  useEffect(() => {
    const bookings = uid ? data : [];
    if (!bookings) return;
    syncReminders(
      bookings,
      (r) => ({ title: t('reviews.reminderTitle', { salon: r.salon }), body: t('reviews.reminderBody', { salon: r.salon, staff: r.staff }) }),
      (r) => ({ title: t('reminder.title', { time: localTime(r.startsAt) }), body: t('reminder.body', { salon: r.salon, staff: r.staff }) }),
    ).catch(() => {});
  }, [uid, data, t]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener(() => router.push('/bookings'));
    return () => sub.remove();
  }, [router]);
}

export function ReviewReminders() {
  useReviewReminders();
  return null;
}
