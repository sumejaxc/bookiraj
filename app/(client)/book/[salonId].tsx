import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { createBooking, getAvailableSlots } from '../../../src/api/booking';
import { getSalon } from '../../../src/api/salons';
import { clearAfterSignIn, setAfterSignIn } from '../../../src/features/auth/afterSignIn';
import { useSession } from '../../../src/features/auth/useSession';
import { clearDraft, peekDraft, saveDraft } from '../../../src/features/booking/draft';
import { SlotGrid } from '../../../src/features/booking/SlotGridView';
import { toSlotRows } from '../../../src/features/booking/slotGrid';
import { Button, Chip, Photo } from '../../../src/components/ui';
import { rpcErrorKey } from '../../../src/lib/errors';
import { formatKm } from '../../../src/lib/format';
import { useTabSpace } from '../../../src/lib/tabSpace';
import { colors, radius, space, type } from '../../../src/lib/theme';
import { dateParts, localDateLabel, localTime, nextDates, todayLocal } from '../../../src/lib/time';

// `at` is a per-open nonce so each Book press starts fresh even on a still-mounted tab.
type Params = { salonId: string; serviceId?: string; serviceIds?: string; staffId?: string; at?: string; resume?: string };
type Step = 'services' | 'staff' | 'day' | 'time' | 'confirm';
const ANY = 'any';
// Errors after which the chosen time is no longer good: pick again from fresh times.
const REPICK = new Set(['slot_taken', 'too_soon', 'too_far', 'outside_hours', 'staff_cannot_do_service']);

export default function Book() {
  const params = useLocalSearchParams<Params>();
  // A new salon/service/hairdresser starts a fresh flow; `resume` alone does not.
  const key = [params.salonId, params.serviceId, params.serviceIds, params.staffId, params.at].join('|');
  return <BookFlow key={key} {...params} />;
}

function BookFlow({ salonId, serviceId, serviceIds, staffId, at, resume }: Params) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const tabSpace = useTabSpace();
  const { session } = useSession();
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId), enabled: !!salonId });

  const [initial] = useState(() => {
    const d = resume ? peekDraft(salonId) : null;
    if (!d) clearDraft();
    if (d) return { selected: d.serviceIds, staff: d.staff as string | null, date: d.date as string | null, slot: d.slot as { staffId: string; startsAt: string } | null, step: 'confirm' as Step };
    const ids = serviceIds ? serviceIds.split(',').filter(Boolean) : serviceId ? [serviceId] : [];
    return { selected: ids, staff: staffId ?? null, date: null, slot: null, step: (ids.length && staffId ? 'day' : 'services') as Step };
  });
  const [selected, setSelected] = useState<string[]>(initial.selected);
  const [staff, setStaff] = useState<string | null>(initial.staff);
  const [date, setDate] = useState<string | null>(initial.date);
  const [slot, setSlot] = useState(initial.slot);
  const [step, setStep] = useState<Step>(initial.step);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);

  useEffect(() => {
    if (resume) clearAfterSignIn();
  }, [resume]);

  const salon = salonQ.data;
  const services = useMemo(() => {
    const byId = new Map((salon?.services ?? []).map((s) => [s.id, s]));
    return selected.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  }, [salon, selected]);
  const chosenIds = services.map((s) => s.id);
  const totalPrice = services.reduce((sum, s) => sum + s.price, 0);
  const totalMinutes = services.reduce((sum, s) => sum + s.minutes, 0);
  const eligible = (salon?.staff ?? []).filter((m) => chosenIds.every((id) => m.serviceIds.includes(id)));
  const staffValid = staff === ANY || eligible.some((m) => m.id === staff);
  const columns = staff === ANY ? eligible : eligible.filter((m) => m.id === staff);

  const slotsQ = useQuery({
    queryKey: ['slots', salonId, chosenIds, date, staff],
    queryFn: () =>
      getAvailableSlots({ salonId, serviceIds: chosenIds, date: date!, staffId: staff === ANY ? undefined : staff! }),
    enabled: !!salon && !!date && chosenIds.length > 0 && staffValid,
  });
  const rows = toSlotRows(slotsQ.data ?? [], columns.map((m) => m.id));

  if (salonQ.isError) return <View style={s.screen}><Text style={s.text}>{t('setup.loadFailed')}</Text></View>;
  if (!salon) return <View style={s.screen} />;

  // Book again with a hairdresser who no longer does all the services: choose again.
  const current: Step =
    chosenIds.length === 0 ? 'services' : step !== 'services' && !staffValid ? 'staff' : step;
  const staffName = (id: string) => salon.staff.find((m) => m.id === id)?.name ?? '';
  const totalText = t('booking.total', { price: formatKm(totalPrice), count: totalMinutes });

  function toggle(id: string) {
    setError(null);
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  function pickDay(d: string) {
    setError(null);
    setDate(d);
    setSlot(null);
    setStep('time');
  }

  async function confirm() {
    if (!slot || !date || !staff) return;
    if (!session) {
      saveDraft({ salonId, serviceIds: chosenIds, staff, date, slot });
      setAfterSignIn({
        pathname: '/book/[salonId]',
        params: { salonId, ...(serviceId ? { serviceId } : {}), ...(serviceIds ? { serviceIds } : {}), ...(staffId ? { staffId } : {}), ...(at ? { at } : {}), resume: '1' },
      });
      router.push('/(auth)/sign-in');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = await createBooking({ salonId, staffId: slot.staffId, serviceIds: chosenIds, startsAt: slot.startsAt });
      clearDraft();
      setDoneId(id);
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['slots', salonId] });
    } catch (e) {
      const k = rpcErrorKey(e);
      setError(t(`errors.${k}`));
      if (REPICK.has(k)) {
        setSlot(null);
        setStep('time');
        slotsQ.refetch();
      }
    } finally {
      setBusy(false);
    }
  }

  if (doneId && slot) {
    return (
      <ScrollView style={s.scroll} contentContainerStyle={s.screen}>
        <Text style={s.title}>{t('booking.booked')}</Text>
        <View style={s.ticket}>
          <Text style={s.time}>{localTime(slot.startsAt)}</Text>
          <Text style={type.heading}>{localDateLabel(slot.startsAt)}</Text>
          <Text style={s.text}>{salon.name}</Text>
          <Text style={s.text}>{staffName(slot.staffId)}</Text>
          <Text style={s.text}>{services.map((x) => x.name).join(', ')}</Text>
          <Text style={s.bold}>{`${t('booking.totalLabel')}: ${formatKm(totalPrice)}`}</Text>
        </View>
        <Button label={t('booking.myBookings')} onPress={() => router.push('/bookings')} />
      </ScrollView>
    );
  }

  const back = (to: Step) => (
    <Pressable onPress={() => { setError(null); setStep(to); }}>
      <Text style={s.link}>{t('booking.back')}</Text>
    </Pressable>
  );

  const dayStrip = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
      {nextDates(todayLocal(), salon.bookingHorizonDays ?? 30).map((d) => {
        const p = dateParts(d);
        const on = d === date;
        return (
          <Pressable key={d} testID={`day-${d}`} accessibilityRole="button" style={[s.day, on && s.on]} onPress={() => pickDay(d)}>
            <Text style={[s.dayText, on && s.onText]}>{t(`booking.weekdayShort${p.weekday}`)}</Text>
            <Text style={[s.dayText, on && s.onText]}>{p.dayMonth}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  const pinned = current === 'services' || (current === 'confirm' && !!slot);

  return (
    <View style={[s.scroll, { paddingBottom: tabSpace }]}>
      <ScrollView contentContainerStyle={s.screen}>
        <Text style={s.title}>{salon.name}</Text>
        {error ? <Text style={s.error}>{error}</Text> : null}

        {current === 'services' ? (
          <>
            <Text style={s.heading}>{t('booking.services')}</Text>
            {salon.services.map((sv) => {
              const on = selected.includes(sv.id);
              return (
                <Pressable key={sv.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[s.option, on && s.optionOn]} onPress={() => toggle(sv.id)}>
                  <View style={s.optionText}>
                    <Text style={s.bold}>{sv.name}</Text>
                    <Text style={type.muted}>{`${formatKm(sv.price)} · ${t('salons.minutes', { count: sv.minutes })}`}</Text>
                  </View>
                  <View style={[s.check, on && s.checkOn]}>{on ? <Text style={s.checkMark}>✓</Text> : null}</View>
                </Pressable>
              );
            })}
          </>
        ) : null}

        {current === 'staff' ? (
          <>
            <Text style={s.heading}>{t('booking.pickStaff')}</Text>
            {eligible.length === 0 ? (
              <Text style={s.text}>{t('booking.noStaff')}</Text>
            ) : (
              [{ id: ANY, name: t('booking.anyone'), photoUrl: null }, ...eligible].map((m) => (
                <Pressable key={m.id} accessibilityRole="button" style={[s.option, staff === m.id && s.optionOn]} onPress={() => { setStaff(m.id); setSlot(null); setStep('day'); }}>
                  <Photo uri={m.photoUrl} name={m.name} style={s.avatar} />
                  <Text style={s.bold}>{m.name}</Text>
                </Pressable>
              ))
            )}
            {back('services')}
          </>
        ) : null}

        {current === 'day' ? (
          <>
            <Text style={s.heading}>{t('booking.pickDay')}</Text>
            {dayStrip}
            {back('staff')}
          </>
        ) : null}

        {current === 'time' ? (
          <>
            {dayStrip}
            <Text style={s.heading}>{t('booking.pickTime')}</Text>
            {slotsQ.isError ? (
              <Text style={s.error}>{t('errors.unknown')}</Text>
            ) : slotsQ.data && rows.length === 0 ? (
              <Text style={s.text}>{t('booking.noTimes')}</Text>
            ) : (
              <SlotGrid
                rows={rows}
                staff={columns}
                onPick={(sid, startsAt) => { setError(null); setSlot({ staffId: sid, startsAt }); setStep('confirm'); }}
              />
            )}
            {back('day')}
          </>
        ) : null}

        {current === 'confirm' && slot ? (
          <>
            <Text style={s.heading}>{t('booking.confirmTitle')}</Text>
            <View style={s.ticket}>
              <Text style={s.time}>{localTime(slot.startsAt)}</Text>
              <Text style={s.text}>{`${t('booking.when')}: ${localDateLabel(slot.startsAt)} ${localTime(slot.startsAt)}`}</Text>
              <Text style={s.text}>{`${t('booking.salon')}: ${salon.name}`}</Text>
              <Text style={s.text}>{`${t('booking.staff')}: ${staffName(slot.staffId)}`}</Text>
              <Text style={s.text}>{`${t('booking.servicesLabel')}: ${services.map((x) => x.name).join(', ')}`}</Text>
            </View>
            {!session ? <Text style={s.text}>{t('booking.signInToBook')}</Text> : null}
            {back('time')}
          </>
        ) : null}
      </ScrollView>

      {pinned ? (
        <View style={s.bar}>
          <Text style={s.total}>{totalText}</Text>
          {current === 'services' ? (
            <Button label={t('booking.next')} disabled={chosenIds.length === 0} onPress={() => setStep('staff')} />
          ) : (
            <Button label={t('booking.confirm')} disabled={busy} onPress={confirm} />
          )}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  screen: { padding: space.lg, gap: space.md, flexGrow: 1 },
  title: type.title,
  heading: { ...type.heading, marginTop: space.xs },
  text: type.body,
  bold: type.strong,
  error: { ...type.strong, color: colors.danger },
  link: { ...type.strong, color: colors.primary, paddingVertical: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: space.lg },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.surface },
  optionText: { flex: 1, gap: 2 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkMark: { color: colors.onPrimary, fontWeight: '800' },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  day: { backgroundColor: colors.surface, borderRadius: radius.md, paddingVertical: space.md, minWidth: 62, alignItems: 'center', gap: 2 },
  on: { backgroundColor: colors.primary },
  dayText: type.strong,
  onText: { color: colors.onPrimary },
  ticket: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.xl, gap: space.sm },
  time: type.display,
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  total: { ...type.strong, flex: 1 },
});
