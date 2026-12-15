begin;
select plan(54);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'colouring')::uuid as colouring,
       (:'fx'::jsonb->>'blowdry')::uuid as blowdry,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset

-- A second salon with its own service (must never be accepted here).
insert into public.salons (name, city) values ('Other', 'Mostar') returning id as osalon \gset
insert into public.services (salon_id, name, price, work_minutes)
  values (:'osalon'::uuid, 'Other cut', 10, 30) returning id as ocut \gset
-- An inactive service of this salon that Amra is linked to.
insert into public.services (salon_id, name, price, work_minutes, active)
  values (:'salon'::uuid, 'Old perm', 50, 30, false) returning id as oldperm \gset
insert into public.staff_services (staff_id, service_id) values (:'amra'::uuid, :'oldperm'::uuid);

-- --------------------------------------------------------- permissions
select ok(has_function_privilege('anon',
  'public.get_available_slots(uuid, uuid[], date, uuid, timestamptz, uuid)', 'execute'),
  'anon can execute get_available_slots');
select ok(has_function_privilege('authenticated',
  'public.get_available_slots(uuid, uuid[], date, uuid, timestamptz, uuid)', 'execute'),
  'authenticated can execute get_available_slots');
select ok(not has_function_privilege('anon',
  'private.slot_problem(uuid, uuid, uuid[], timestamptz, timestamptz, boolean)', 'execute'),
  'anon cannot execute slot_problem');
select ok(not has_function_privilege('authenticated',
  'private.slot_problem(uuid, uuid, uuid[], timestamptz, timestamptz, boolean)', 'execute'),
  'authenticated cannot execute slot_problem');
select is((select prosecdef from pg_proc where oid =
  'public.get_available_slots(uuid, uuid[], date, uuid, timestamptz, uuid)'::regprocedure),
  true, 'get_available_slots is security definer');

select tests.as_anon();
select throws_ok(format($q$select private.slot_problem(%L, %L, array[%L]::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', true)$q$, :'salon', :'amra', :'haircut'),
  '42501', null, 'anon is refused calling slot_problem');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  54, 'anon gets free times (Amra 30 + Lejla 24)');
select tests.as_postgres();

-- --------------------------------------------------------- Lejla's day
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'lejla'::uuid, '2027-02-28 12:00Z')),
  24, 'Lejla: 24 haircut starts');
select ok(not exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'lejla'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 11:30+01'), 'Lejla: 11:30 absent (runs into lunch)');
select ok(exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'lejla'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 13:00+01'), 'Lejla: 13:00 present');

-- ---------------------------------------------------------- Amra's day
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')),
  30, 'Amra: 30 haircut starts');
select is((select min(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')),
  '2027-03-01 09:00+01'::timestamptz, 'Amra: first haircut 09:00');
select is((select max(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')),
  '2027-03-01 16:15+01'::timestamptz, 'Amra: last haircut 16:15');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')
  where staff_id = :'amra'::uuid), 30, 'Amra: 30 starts also without staff filter');

-- ordering
select is((select array_agg(staff_id order by n) from (
    select staff_id, row_number() over () n from public.get_available_slots(
      :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')
    limit 2) x),
  (select array_agg(id order by id) from public.staff where id in (:'amra'::uuid, :'lejla'::uuid)),
  'ordered by starts_at, then staff_id');

-- ---------------------------------------------------- clean-up must fit
select is((select max(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'blowdry']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')),
  '2027-03-01 16:15+01'::timestamptz, 'Amra: last blowdry 16:15 (cleanup fits)');

-- ---------------------------------------------------- several services
select is((select max(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'colouring', :'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')),
  '2027-03-01 14:45+01'::timestamptz, 'Amra: last colouring+haircut 14:45');
select ok(not exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'colouring', :'haircut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')
  where staff_id = :'lejla'::uuid), 'Lejla absent: she does not do colouring');

-- -------------------------------------------------------- minimum notice
select is((select min(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-03-01 08:30Z')),
  '2027-03-01 10:30+01'::timestamptz, 'min notice: first start 10:30');

-- --------------------------------------------------------------- horizon
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-04-01', null, '2027-03-01 06:00Z')),
  0, 'beyond horizon: no rows');
select ok((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-31', null, '2027-03-01 06:00Z')) > 0,
  'last horizon day still has rows');

-- -------------------------------------------------------- daylight saving
select is((select min(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-28', :'amra'::uuid, '2027-03-20 12:00Z')),
  '2027-03-28 08:00Z'::timestamptz, 'DST: Sunday first start is 10:00 local = 08:00Z');
select is((select max(starts_at) from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-28', :'amra'::uuid, '2027-03-20 12:00Z')),
  '2027-03-28 13:15+02'::timestamptz, 'DST: Sunday last start is 13:15 local');

-- ------------------------------------------------------ invalid service lists
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[]::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'empty service list: no rows');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, null, '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'null service list: no rows');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut', :'ocut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'service from another salon: no rows');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut', gen_random_uuid()]::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'unknown service id: no rows');
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut', :'oldperm']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'inactive service: no rows');
select is((select count(*)::int from public.get_available_slots(
  :'osalon'::uuid, array[:'haircut']::uuid[], '2027-03-01', null, '2027-02-28 12:00Z')),
  0, 'services and staff of another salon are not offered');

-- ------------------------------------------------- slot_problem (no state)
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', true), null, 'slot_problem: bookable');
select is(private.slot_problem(:'salon', :'lejla', array[:'colouring']::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', true), 'staff_cannot_do_service', 'slot_problem: lejla colouring');
select is(private.slot_problem(:'salon', :'amra', array[:'ocut']::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', true), 'staff_cannot_do_service', 'slot_problem: other salon service');
select is(private.slot_problem(:'salon', :'amra', array[:'oldperm']::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', false), 'staff_cannot_do_service', 'slot_problem: inactive service, even without rules');
select is(private.slot_problem(:'salon', :'amra', array[]::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', false), 'staff_cannot_do_service', 'slot_problem: empty list');
select is(private.slot_problem(:'osalon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 10:00+01', '2027-02-28 12:00Z', true), 'staff_cannot_do_service', 'slot_problem: staff of another salon');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 10:00+01', '2027-03-01 08:30Z', true), 'too_soon', 'slot_problem: too soon');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-04-01 10:00+02', '2027-03-01 06:00Z', true), 'too_far', 'slot_problem: too far');
select is(private.slot_problem(:'salon', :'lejla', array[:'haircut']::uuid[],
  '2027-03-01 11:30+01', '2027-02-28 12:00Z', true), 'outside_hours', 'slot_problem: across lunch');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 16:30+01', '2027-02-28 12:00Z', true), 'outside_hours', 'slot_problem: past closing');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-07 09:00+01', '2027-02-28 12:00Z', true), 'outside_hours', 'slot_problem: before Sunday opening');
select is(private.slot_problem(:'salon', :'lejla', array[:'colouring']::uuid[],
  '2027-03-01 08:00+01', '2027-03-01 07:30Z', true), 'staff_cannot_do_service', 'slot_problem: service checked first');
select is(private.slot_problem(:'salon', :'lejla', array[:'haircut']::uuid[],
  '2027-03-01 11:30+01', '2027-03-01 07:30Z', false), null, 'slot_problem: rules skipped for manual');

-- ---------------------------------------------------------------- time off
insert into public.time_off (staff_id, period)
  values (:'amra'::uuid, '[2027-03-01 13:00+01,2027-03-01 15:00+01)');
select ok(exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 12:15+01'), 'time off: 12:15 present');
select ok(not exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 12:30+01'), 'time off: 12:30 absent');
select ok(exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 15:00+01'), 'time off: 15:00 present');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 12:30+01', '2027-02-28 12:00Z', true), 'outside_hours', 'slot_problem: time off is outside hours');

-- ---------------------------------------------------------- waiting time
insert into public.salon_clients (salon_id, full_name, phone)
  values (:'salon'::uuid, 'Walk In', '+38761999888') returning id as sc \gset
insert into public.bookings (salon_id, staff_id, salon_client_id, source, starts_at, ends_at, total_price)
  values (:'salon'::uuid, :'amra'::uuid, :'sc'::uuid, 'manual',
          '2027-03-01 10:00+01', '2027-03-01 11:20+01', 80)
  returning id as b1 \gset
insert into public.booking_busy (booking_id, staff_id, period)
  select :'b1'::uuid, :'amra'::uuid, period from public.booking_segments(
    array[:'colouring']::uuid[], '2027-03-01 10:00+01');
select ok(exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'fringe']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 10:30+01'), 'waiting: fringe at 10:30 present');
select ok(not exists (select 1 from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-01', :'amra'::uuid, '2027-02-28 12:00Z')
  where starts_at = '2027-03-01 10:30+01'), 'waiting: haircut at 10:30 absent');
select is(private.slot_problem(:'salon', :'amra', array[:'fringe']::uuid[],
  '2027-03-01 10:30+01', '2027-02-28 12:00Z', true), null, 'slot_problem: fringe in the wait');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 10:30+01', '2027-02-28 12:00Z', true), 'slot_taken', 'slot_problem: taken');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 10:30+01', '2027-02-28 12:00Z', false), 'slot_taken', 'slot_problem: taken, manual');
select is(private.slot_problem(:'salon', :'amra', array[:'haircut']::uuid[],
  '2027-03-01 07:30+01', '2027-03-01 07:00Z', true), 'too_soon', 'slot_problem: too_soon before outside_hours');

-- --------------------------------------------------------- inactive staff
update public.staff set active = false where id = :'lejla'::uuid;
select is((select count(*)::int from public.get_available_slots(
  :'salon'::uuid, array[:'haircut']::uuid[], '2027-03-02', :'lejla'::uuid, '2027-02-28 12:00Z')),
  0, 'inactive staff are never offered');
select is(private.slot_problem(:'salon', :'lejla', array[:'haircut']::uuid[],
  '2027-03-02 10:00+01', '2027-02-28 12:00Z', true), 'staff_cannot_do_service', 'slot_problem: inactive staff');

select * from finish();
rollback;
