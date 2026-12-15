import { useQueryClient } from '@tanstack/react-query';
import * as Calendar from 'expo-calendar/legacy';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Platform } from 'react-native';

import { cancelBooking, type MyBooking } from '../../api/booking';
import { rpcErrorKey } from '../../lib/errors';

// What a client can do with an appointment, from the list or its own page.
export function useBookingActions() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['my-bookings'] });

  return {
    error,
    refresh,
    open: (b: MyBooking) => router.push({ pathname: '/appointment/[id]', params: { id: b.id } }),
    askCancel(b: MyBooking) {
      Alert.alert(t('bookings.cancelTitle'), undefined, [
        { text: t('bookings.cancelNo'), style: 'cancel' },
        {
          text: t('bookings.cancelYes'),
          style: 'destructive',
          onPress: async () => {
            setError(null);
            try {
              await cancelBooking(b.id);
            } catch (e) {
              setError(t(`errors.${rpcErrorKey(e)}`));
            }
            refresh();
          },
        },
      ]);
    },
    bookAgain(b: MyBooking) {
      router.push({
        pathname: '/book/[salonId]',
        params: { salonId: b.salonId, serviceIds: b.serviceIds.join(','), staffId: b.staffId, at: String(Date.now()) },
      });
    },
  };
}

// The phone's own "new event" screen, filled in; nothing is saved without a tap.
export const addToCalendar = (b: MyBooking) =>
  Calendar.createEventInCalendarAsync({
    title: `${b.salonName}: ${b.services.join(', ')}`,
    startDate: new Date(b.startsAt),
    endDate: new Date(b.endsAt ?? b.startsAt),
    location: [b.salonAddress, b.salonCity].filter(Boolean).join(', '),
    notes: b.staffName,
  });

export const call = (phone: string) => Linking.openURL(`tel:${phone}`);

export function directions(b: MyBooking) {
  const to = b.latitude != null && b.longitude != null
    ? `${b.latitude},${b.longitude}`
    : encodeURIComponent([b.salonName, b.salonAddress, b.salonCity].filter(Boolean).join(', '));
  Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${to}` : `https://www.google.com/maps/dir/?api=1&destination=${to}`);
}
