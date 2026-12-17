import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoPicker } from '../../../src/features/booking/Photos';
import { attachBookingPhotos, createBooking, createPackageBooking, getAvailableSlots, getFreeDays, setBookingNote, joinWaitlist } from '../../../src/api/booking';
import { getSalon } from '../../../src/api/salons';
import { clearAfterSignIn, setAfterSignIn } from '../../../src/features/auth/afterSignIn';
import { useSession } from '../../../src/features/auth/useSession';
import { clearDraft, peekDraft, saveDraft } from '../../../src/features/booking/draft';
import { BookingCalendar } from '../../../src/features/booking/BookingCalendar';
import { BookedMoment } from '../../../src/features/booking/BookedMoment';
import { Ticket } from '../../../src/features/booking/Ticket';
import { TimeList } from '../../../src/features/booking/TimeList';
import { toSlotRows } from '../../../src/features/booking/slotGrid';
import { askToNotify } from '../../../src/features/notifications/reviewReminders';
import { ScreenHeader } from '../../../src/components/ScreenHeader';
import { Button, Chip, Photo } from '../../../src/components/ui';
import { bestDeals } from '../../../src/lib/deals';
import { rpcErrorKey } from '../../../src/lib/errors';
import { ALL, firstGroup, GroupChips, groupOf } from '../../../src/features/salon/GroupChips';
import { groupServices, needsHeadings } from '../../../src/lib/serviceGroups';
import { priceFor, priceRange, pricesVary, totalFor } from '../../../src/lib/pricing';
import { quoteBooking } from '../../../src/api/promotions';
import { formatKm } from '../../../src/lib/format';
import { colors, radius, space, type, themed } from '../../../src/lib/theme';
import { dateParts, localDateLabel, localTime, nextDates, todayLocal } from '../../../src/lib/time';

// `at` is a per-open nonce so each Book press starts fresh even on a still-mounted tab.
type Params = { salonId: string; serviceId?: string; serviceIds?: string; staffId?: string; at?: string; resume?: string; packageId?: string; date?: string };
type Step = 'services' | 'staff' | 'day' | 'time' | 'note' | 'confirm';
const ANY = 'any';
// Errors after which the chosen time is no longer good: pick again from fresh times.
const REPICK = new Set(['slot_taken', 'too_soon', 'too_far', 'outside_hours', 'staff_cannot_do_service']);

export default function Book() {
  const params = useLocalSearchParams<Params>();
  // A new salon/service/hairdresser starts a fresh flow; `resume` alone does not.
  const key = [params.salonId, params.serviceId, params.serviceIds, params.staffId, params.at, params.packageId, params.date].join('|');
  return <BookFlow key={key} {...params} />;
}

function BookFlow({ salonId, serviceId, serviceIds, staffId, at, resume, packageId, date: asked }: Params) {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const salonQ = useQuery({ queryKey: ['salon', salonId], queryFn: () => getSalon(salonId), enabled: !!salonId });

  const [initial] = useState(() => {
    const d = resume ? peekDraft(salonId) : null;
    if (!d) clearDraft();
    if (d) return { note: d.note ?? '', selected: d.serviceIds, staff: d.staff as string | null, date: d.date as string | null, slot: d.slot as { staffId: string; startsAt: string } | null, step: 'confirm' as Step };
    const ids = serviceIds ? serviceIds.split(',').filter(Boolean) : serviceId ? [serviceId] : [];
    return { note: '', selected: ids, staff: staffId ?? null, date: asked ?? null, slot: null, step: (ids.length && staffId ? 'day' : packageId ? 'staff' : 'services') as Step };
  });
  const [selected, setSelected] = useState<string[]>(initial.selected);
  const [staff, setStaff] = useState<string | null>(initial.staff);
  const [date, setDate] = useState<string | null>(initial.date);
  const [slot, setSlot] = useState(initial.slot);
  const [note, setNote] = useState(initial.note);
  // Pictures stay on this phone until the booking is made; they are not kept in the draft.
  const [photos, setPhotos] = useState<string[]>([]);
  const [step, setStep] = useState<Step>(initial.step);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<string | null>(null);
  const [celebrated, setCelebrated] = useState(false);
  const celebrate = useCallback(() => setCelebrated(true), []);

  useEffect(() => {
    if (resume) clearAfterSignIn();
  }, [resume]);

  const salon = salonQ.data;
  const services = useMemo(() => {
    const byId = new Map((salon?.services ?? []).map((s) => [s.id, s]));
    return selected.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  }, [salon, selected]);
  const chosenIds = services.map((s) => s.id);
  // A package keeps its price only with exactly its own services.
  const pack = salon?.packages?.find((p) => p.id === packageId && p.serviceIds.join() === chosenIds.join());
  const eligible = (salon?.staff ?? []).filter((m) => chosenIds.every((id) => m.serviceIds.includes(id)));
  // Prices depend on who does it: the worker of the picked time, or the one chosen, else "from" the cheapest.
  const payer = (salon?.staff ?? []).find((m) => m.id === (slot?.staffId ?? (staff !== ANY ? staff : null))) ?? null;
  const priced = services.map((sv) => ({ ...sv, price: payer ? priceFor(sv, payer) : priceRange(sv, eligible.length ? eligible : (salon?.staff ?? [])).from }));
  const isFrom = !payer && pricesVary(services, eligible.length ? eligible : (salon?.staff ?? []));
  // Services picked one by one get the package price too.
  const deals = pack ? [] : bestDeals(priced, salon?.packages ?? []);
  const localTotal = priced.reduce((sum, sv) => sum + sv.price, 0) - deals.reduce((sum, d) => sum + d.saving, 0);
  // Once a time is picked the server says what it costs then: a promotion can apply on that day and hour.
  const quoteQ = useQuery({
    queryKey: ['quote', salonId, chosenIds, slot?.startsAt, slot?.staffId],
    queryFn: () => quoteBooking({ salonId, serviceIds: chosenIds, startsAt: slot!.startsAt, staffId: slot!.staffId }),
    enabled: !!slot && !pack && chosenIds.length > 0,
  });
  const quote = pack ? undefined : quoteQ.data;
  const totalPrice = pack?.price ?? quote?.total ?? localTotal;
  // The ticket lists the offer like a package deal, with what it saves.
  const ticketDeals = quote?.names && quote.total < quote.listTotal ? [{ name: quote.names, saving: quote.listTotal - quote.total }] : deals;
  const totalMinutes = services.reduce((sum, s) => sum + s.minutes, 0);
  const staffValid = staff === ANY || eligible.some((m) => m.id === staff);
  const columns = staff === ANY ? eligible : eligible.filter((m) => m.id === staff);

  const staffId_ = staff === ANY ? undefined : (staff ?? undefined);
  const ready = !!salon && chosenIds.length > 0 && staffValid;
  const days = nextDates(todayLocal(), salon?.bookingHorizonDays ?? 30);
  const freeQ = useQuery({
    queryKey: ['free-days', salonId, chosenIds, staff, days[0], days.length],
    queryFn: () => getFreeDays({ salonId, serviceIds: chosenIds, from: days[0], days: days.length, staffId: staffId_ }),
    enabled: ready,
  });
  const free = freeQ.data && new Map(freeQ.data.map((d) => [d.day, d.free]));
  // Until a day is picked, open on the first one with a free time.
  const day = date ?? days.find((d) => (free?.get(d) ?? 0) > 0) ?? null;
  const slotsQ = useQuery({
    queryKey: ['slots', salonId, chosenIds, day, staff],
    queryFn: () => getAvailableSlots({ salonId, serviceIds: chosenIds, date: day!, staffId: staffId_ }),
    enabled: ready && !!day,
  });
  const rows = toSlotRows(slotsQ.data ?? [], columns.map((m) => m.id));

  // Book again with a hairdresser who no longer does all the services: choose again.
  const current: Step =
    chosenIds.length === 0 ? 'services' : step !== 'services' && !staffValid ? 'staff' : step;

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // One step at a time; from the first step, back to where booking was opened.
  function goBack() {
    setError(null);
    if (doneId) return router.canDismiss() ? router.dismissAll() : router.replace('/');
    if (current === 'confirm') return setStep('note');
    if (current === 'note') return setStep('time');
    if (current === 'day' || current === 'time') return setStep('staff');
    if (current === 'staff' && !packageId) return setStep('services');
    return leave();
  }
  // Android's own back button does the same.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        goBack();
        return true;
      });
      return () => sub.remove();
    }, [current, doneId]),
  );
  // The ✕ leaves booking in one tap, back to the map, list or My bookings.
  const exit = () => (router.canDismiss() ? router.dismissAll() : router.replace('/'));
  function close() {
    // Already booked: there is nothing left to lose.
    if (doneId) return exit();
    Alert.alert(t('booking.exitTitle'), t('booking.exitBody'), [
      { text: t('booking.exitStay'), style: 'cancel' },
      { text: t('booking.exitLeave'), style: 'destructive', onPress: exit },
    ]);
  }
  const header = (background?: string) => <ScreenHeader title={t('booking.title')} onBack={goBack} onClose={close} background={background} />;

  if (salonQ.isError) return <View style={s.scroll}>{header()}<Text style={s.failed}>{t('setup.loadFailed')}</Text></View>;
  if (!salon) return <View style={s.scroll}>{header()}</View>;

  const staffName = (id: string) => salon.staff.find((m) => m.id === id)?.name ?? '';
  // No free time on a day someone works: it is booked up, and may free up.
  const works = new Set(columns.flatMap((m) => m.weekdays ?? []));
  const fullDays = new Set(free ? days.filter((d) => d > todayLocal() && !free.get(d) && works.has(dateParts(d).weekday)) : []);

  function askToWait(d: string) {
    if (!session) return router.push('/(auth)/sign-in');
    Alert.alert(t('waiting.askTitle'), t('waiting.askBody', { day: dateParts(d).dayMonth }), [
      { text: t('bookings.cancelNo'), style: 'cancel' },
      {
        text: t('waiting.askYes'),
        onPress: async () => {
          try {
            await joinWaitlist({ salonId, staffId: staffId_, serviceIds: chosenIds, day: d });
          } catch (e) {
            setError(t(`errors.${rpcErrorKey(e)}`));
            return;
          }
          queryClient.invalidateQueries({ queryKey: ['waitlist'] });
          Alert.alert(t('waiting.joined'));
        },
      },
    ]);
  }
  const totalText = t('booking.total', { price: isFrom ? t('search.from', { price: formatKm(totalPrice) }) : formatKm(totalPrice), count: totalMinutes });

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

  // One last look before the time is taken. Signed out, signing in comes first.
  function askToBook() {
    if (!session || !slot) return confirm();
    Alert.alert(
      t('booking.sureTitle'),
      t('booking.sureBody', { salon: salon!.name, when: `${localDateLabel(slot.startsAt)} ${localTime(slot.startsAt)}`, price: formatKm(totalPrice) }),
      [
        { text: t('bookings.cancelNo'), style: 'cancel' },
        { text: t('booking.sureYes'), onPress: () => confirm() },
      ],
    );
  }

  async function confirm(auth: '/(auth)/sign-in' | '/(auth)/sign-up' = '/(auth)/sign-in') {
    if (!slot || !day || !staff) return;
    if (!session) {
      saveDraft({ salonId, serviceIds: chosenIds, staff, date: day, slot, note });
      setAfterSignIn({
        pathname: '/book/[salonId]',
        params: { salonId, ...(serviceId ? { serviceId } : {}), ...(serviceIds ? { serviceIds } : {}), ...(staffId ? { staffId } : {}), ...(at ? { at } : {}), ...(packageId ? { packageId } : {}), resume: '1' },
      });
      router.push(auth);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const id = pack
        ? await createPackageBooking({ packageId: pack.id, staffId: slot.staffId, startsAt: slot.startsAt })
        : await createBooking({ salonId, staffId: slot.staffId, serviceIds: chosenIds, startsAt: slot.startsAt });
      clearDraft();
      // The booking stands even if the note doesn't get through.
      if (note.trim()) await setBookingNote(id, note).catch(() => setError(t('booking.noteFailed')));
      if (photos.length && session) await attachBookingPhotos(id, session.user.id, photos).catch(() => setError(t('booking.photoFailed')));
      setDoneId(id);
      // Ask here, where "we'll remind you to rate it" makes sense.
      askToNotify()
        .then(() => queryClient.invalidateQueries({ queryKey: ['my-bookings'] }))
        .catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['slots', salonId] });
      queryClient.invalidateQueries({ queryKey: ['free-days', salonId] });
    } catch (e) {
      const k = rpcErrorKey(e);
      setError(t(`errors.${k}`));
      if (REPICK.has(k)) {
        setSlot(null);
        setStep('time');
        slotsQ.refetch();
        freeQ.refetch();
      }
    } finally {
      setBusy(false);
    }
  }

  const ticket = (startsAt: string, staffId: string, onChangeTime?: () => void) => (
    <Ticket
      salon={salon}
      staff={salon.staff.find((m) => m.id === staffId) ?? { name: '', photoUrl: null }}
      services={priced}
      packageName={pack?.name}
      deals={ticketDeals}
      startsAt={startsAt}
      minutes={totalMinutes}
      total={totalPrice}
      onChangeTime={onChangeTime}
      backdrop={colors.page}
    />
  );

  if (doneId && slot) {
    return (
      <View style={s.tinted}>
      {celebrated ? null : <BookedMoment onDone={celebrate} />}
      {header(colors.page)}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.screen}>
        <View style={s.doneHead}>
          <View style={s.tick}><Text style={s.tickMark}>✓</Text></View>
          <Text style={s.title}>{t('booking.booked')}</Text>
        </View>
        {ticket(slot.startsAt, slot.staffId)}
        {error ? <Text style={s.error}>{error}</Text> : null}
        {note.trim() && !error ? <Text style={s.sent}>{`${t('booking.yourNote')}: ${note.trim()}`}</Text> : null}
        <Button label={t('booking.myBookings')} onPress={() => router.dismissTo('/bookings')} style={{ marginTop: space.md }} />
      </ScrollView>
      </View>
    );
  }

  const confirming = current === 'confirm' && !!slot;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[confirming ? s.tinted : s.scroll, { paddingBottom: insets.bottom }]}>
      {header(confirming ? colors.page : undefined)}
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.screen}>
        <View>
          <Text style={s.title}>
            {confirming ? t('booking.confirmTitle') : current === 'services' ? t('booking.services') : current === 'note' ? t('booking.noteHeading') : salon.name}
          </Text>
          {current === 'services' || current === 'note' ? <Text style={type.muted}>{salon.name}</Text> : null}
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}

        {current === 'services' ? (
          <>
            {(() => {
              const groups = groupServices(salon.services);
              const grouped = needsHeadings(groups);
              // Open on the group of what was already picked on the salon page, else the featured ones.
              const key = grouped ? (group ?? (selected[0] ? groupOf(groups, selected[0]) : firstGroup(groups))) : ALL;
              const shown = !grouped ? groups : key === ALL ? groups.filter((g) => g.kind !== 'featured') : groups.filter((g) => g.key === key);
              return (
                <>
                  {grouped ? <GroupChips groups={groups} value={key} onChange={setGroup} picked={selected} /> : null}
                  {shown.map((g) => (
                    <View key={g.key} style={{ gap: space.md }}>
                      {grouped && key === ALL ? <Text style={s.groupHeading}>{g.kind === 'rest' ? t('serviceGroups.rest') : g.title}</Text> : null}
                      {g.items.map((sv) => {
                        const on = selected.includes(sv.id);
                        return (
                          <Pressable key={sv.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={[s.service, on && s.optionOn]} onPress={() => toggle(sv.id)}>
                            <View style={[s.check, on && s.checkOn]}>{on ? <Text style={s.checkMark}>✓</Text> : null}</View>
                            <View style={s.optionText}>
                              <Text style={s.bold}>{sv.name}</Text>
                              <Text style={type.muted}>{t('salons.minutes', { count: sv.minutes })}</Text>
                            </View>
                            <Text style={s.price}>{sv.varies ? t('search.from', { price: formatKm(sv.fromPrice ?? sv.price) }) : formatKm(sv.fromPrice ?? sv.price)}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </>
              );
            })()}
          </>
        ) : null}

        {current === 'staff' ? (
          <>
            {pack ? (
              <Text style={s.bold}>{`${pack.name}: ${services.map((x) => x.name).join(', ')}`}</Text>
            ) : (
              <View style={{ alignSelf: 'flex-start' }}>
                <Chip label={`${services.map((x) => x.name).join(', ')} ▾`} on={false} onPress={() => { setError(null); setStep('services'); }} />
              </View>
            )}
            <Text style={s.heading}>{t('booking.pickStaff')}</Text>
            {!pack && pricesVary(services, eligible) ? <Text style={type.muted}>{t('priceMode.differShort')}</Text> : null}
            {eligible.length === 0 ? (
              <Text style={s.text}>{t('booking.noStaff')}</Text>
            ) : (
              [{ id: ANY, name: t('booking.anyone'), photoUrl: null }, ...eligible].map((m) => (
                <Pressable key={m.id} accessibilityRole="button" style={[s.option, staff === m.id && s.optionOn]} onPress={() => { setStaff(m.id); setSlot(null); setStep('day'); }}>
                  <Photo uri={m.photoUrl} name={m.name} style={s.avatar} />
                  <Text style={[s.bold, { flex: 1 }]}>{m.name}</Text>
                  {pack ? null : (
                    <Text style={s.price}>
                      {m.id === ANY
                        ? pricesVary(services, eligible) ? t('search.from', { price: formatKm(totalFor(services, null, salon.packages ?? [], eligible)) }) : formatKm(totalFor(services, null, salon.packages ?? [], eligible))
                        : formatKm(totalFor(services, m, salon.packages ?? []))}
                    </Text>
                  )}
                </Pressable>
              ))
            )}
          </>
        ) : null}

        {current === 'day' || current === 'time' ? (
          <>
            <View style={{ alignSelf: 'flex-start' }}>
              <Chip label={`${t('booking.staff')}: ${staff === ANY ? t('booking.anyone') : staffName(staff!)} ▾`} on={false} onPress={() => { setError(null); setStep('staff'); }} />
            </View>
            <BookingCalendar days={days} free={free} selected={day} onPick={pickDay} full={fullDays} onFull={askToWait} />
            <Text style={s.heading}>{t('booking.pickTime')}</Text>
            {slotsQ.isError || freeQ.isError ? <Text style={s.error}>{t('errors.unknown')}</Text> : null}
            {freeQ.data && !day ? (
              <Text style={s.text}>{t('booking.noDays')}</Text>
            ) : slotsQ.data && rows.length === 0 ? (
              <Text style={s.text}>{t('booking.noTimes')}</Text>
            ) : (
              <TimeList
                rows={rows}
                staff={columns}
                onPick={(sid, startsAt) => { setError(null); setDate(day); setSlot({ staffId: sid, startsAt }); setStep('note'); }}
              />
            )}
          </>
        ) : null}

        {current === 'note' && slot ? (
          <>
            <Text style={s.text}>{t('booking.noteHint')}</Text>
            <TextInput
              accessibilityLabel={t('booking.noteTitle')}
              placeholder={t('booking.notePlaceholder')}
              placeholderTextColor={colors.placeholder}
              value={note}
              onChangeText={setNote}
              maxLength={500}
              multiline
              style={s.noteInput}
            />
            <Text style={s.counter}>{`${note.length}/500`}</Text>
            <Text style={s.text}>{t('booking.photoHint')}</Text>
            <PhotoPicker uris={photos} onChange={setPhotos} />
          </>
        ) : null}

        {current === 'confirm' && slot ? (
          <>
            {ticket(slot.startsAt, slot.staffId, () => { setError(null); setStep('time'); })}
            <Pressable accessibilityRole="button" style={s.noteCard} onPress={() => { setError(null); setStep('note'); }}>
              <View style={{ flex: 1 }}>
                <Text style={type.strong}>{note.trim() ? t('booking.yourNote') : t('booking.addNote')}</Text>
                {note.trim() ? <Text style={type.body}>{note.trim()}</Text> : null}
                {photos.length ? <Text style={type.muted}>{`${t('booking.photos')}: ${photos.length}`}</Text> : null}
              </View>
              {note.trim() || photos.length ? <Text style={s.edit}>{t('booking.editNote')}</Text> : null}
            </Pressable>
            {!session ? (
              <View style={s.signIn}>
                <Text style={type.heading}>{t('booking.signInTitle')}</Text>
                <Text style={type.muted}>{t('booking.signInToBook')}</Text>
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>

      {current === 'services' ? (
        <View style={[s.actions, s.summary]}>
          <View style={{ flex: 1 }}>
            {deals.map((d) => (
              <Text key={d.name} style={s.deal}>{`${d.name}: ${t('packages.save', { amount: formatKm(d.saving) })}`}</Text>
            ))}
            <Text style={s.total}>{chosenIds.length ? totalText : t('booking.pickService')}</Text>
          </View>
          <Button label={t('booking.next')} disabled={chosenIds.length === 0} onPress={() => setStep(staffId && staff === staffId && staffValid ? 'day' : 'staff')} />
        </View>
      ) : null}
      {current === 'note' && slot ? (
        <View style={s.actions}>
          <Button label={note.trim() || photos.length ? t('booking.next') : t('booking.skipNote')} onPress={() => setStep('confirm')} />
        </View>
      ) : null}
      {confirming ? (
        <View style={s.actions}>
          <Button label={session ? t('booking.confirm') : t('booking.signInAndBook')} disabled={busy} onPress={askToBook} />
          {!session ? <Button label={t('booking.createAccount')} variant="soft" onPress={() => confirm('/(auth)/sign-up')} /> : null}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const s = themed(() => StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  screen: { padding: space.lg, gap: space.md, flexGrow: 1 },
  title: type.title,
  heading: { ...type.heading, marginTop: space.xs },
  text: type.body,
  bold: type.strong,
  error: { ...type.strong, color: colors.danger },
  noteCard: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.background, borderRadius: radius.lg, padding: space.lg, marginTop: space.sm },
  edit: { ...type.strong, color: colors.primary },
  counter: { ...type.muted, textAlign: 'right' },
  noteInput: { ...type.body, fontSize: 18, minHeight: 170, textAlignVertical: 'top', backgroundColor: colors.background, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.primary, padding: space.lg },
  sent: { ...type.muted, textAlign: 'center' },
  failed: { ...type.body, padding: space.lg },
  service: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.lg, padding: space.lg },
  price: type.heading,
  groupHeading: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: space.sm },
  deal: { alignSelf: 'flex-start', overflow: 'hidden', backgroundColor: colors.accent, color: colors.onAccent, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 2, fontWeight: '800', fontSize: 13, marginBottom: 4 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: space.lg, boxShadow: '0 -4px 16px rgba(33, 26, 41, 0.08)' },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, padding: space.lg },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.surface },
  optionText: { flex: 1, gap: 2 },
  check: { width: 26, height: 26, borderRadius: 8, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkMark: { color: colors.text, fontWeight: '800' },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  tinted: { flex: 1, backgroundColor: colors.page },
  doneHead: { alignItems: 'center', gap: space.sm },
  tick: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  tickMark: { fontSize: 34, fontWeight: '800', color: colors.text },
  signIn: { alignItems: 'center', gap: space.xs, paddingTop: space.lg },
  actions: { padding: space.lg, gap: space.sm, backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  total: { ...type.strong, flex: 1 },
}));
