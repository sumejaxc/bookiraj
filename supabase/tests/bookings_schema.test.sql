begin;
select plan(23);

select tests.create_user('ana@test.ba', 'Ana', '+387 61 111 222') as ana \gset
select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'colouring')::uuid as colouring,
       (:'fx'::jsonb->>'blowdry')::uuid as blowdry,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset

-- ------------------------------------------------------------ segments
select is(
  (select array_agg(period order by lower(period)) from public.booking_segments(
     array[:'colouring', :'haircut']::uuid[], '2027-03-01 09:00+01')),
  array['[2027-03-01 09:00+01,2027-03-01 09:30+01)'::tstzrange,
        '[2027-03-01 10:00+01,2027-03-01 11:05+01)'::tstzrange],
  'colouring then haircut: wait gap, finish merges with haircut');
select is(
  (select array_agg(period) from public.booking_segments(array[:'blowdry']::uuid[], '2027-03-01 09:00+01')),
  array['[2027-03-01 09:00+01,2027-03-01 09:40+01)'::tstzrange],
  'blowdry includes cleanup');
select is(public.booking_client_end(array[:'blowdry']::uuid[], '2027-03-01 09:00+01'),
  '2027-03-01 09:30+01'::timestamptz, 'client end excludes cleanup');
select is(public.booking_client_end(array[:'colouring', :'haircut']::uuid[], '2027-03-01 09:00+01'),
  '2027-03-01 11:05+01'::timestamptz, 'client end of two services');

-- ------------------------------------------------- overlap constraint
select tests.as_postgres();
insert into public.salon_clients (salon_id, full_name, phone)
  values (:'salon'::uuid, 'Walk In', '+38761999888') returning id as sc \gset
insert into public.bookings (salon_id, staff_id, salon_client_id, source, starts_at, ends_at, total_price)
  values (:'salon'::uuid, :'amra'::uuid, :'sc'::uuid, 'manual',
          '2027-03-01 10:00+01', '2027-03-01 11:10+01', 80)
  returning id as b1 \gset
insert into public.booking_busy (booking_id, staff_id, period)
  select :'b1'::uuid, :'amra'::uuid, period from public.booking_segments(
    array[:'colouring']::uuid[], '2027-03-01 10:00+01');

select lives_ok(format($q$insert into public.booking_busy (booking_id, staff_id, period)
  values (%L, %L, '[2027-03-01 10:30+01,2027-03-01 10:50+01)')$q$, :'b1', :'amra'),
  'fringe fits in the wait');
select throws_ok(format($q$insert into public.booking_busy (booking_id, staff_id, period)
  values (%L, %L, '[2027-03-01 10:30+01,2027-03-01 11:15+01)')$q$, :'b1', :'amra'),
  '23P01', null, 'overlap with another stretch is rejected');
select lives_ok(format($q$insert into public.booking_busy (booking_id, staff_id, period)
  values (%L, %L, '[2027-03-01 10:00+01,2027-03-01 10:45+01)')$q$, :'b1', :'lejla'),
  'other staff member is independent');

insert into public.booking_services (booking_id, position, service_id, price)
  values (:'b1'::uuid, 1, :'colouring'::uuid, 80);

-- app booking for Ana, linked client record
insert into public.salon_clients (salon_id, user_id, full_name, phone)
  values (:'salon'::uuid, :'ana'::uuid, 'Ana', '+38761111222') returning id as sca \gset
insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source, starts_at, ends_at, total_price)
  values (:'salon'::uuid, :'lejla'::uuid, :'sca'::uuid, :'ana'::uuid, 'app',
          '2027-03-02 10:00+01', '2027-03-02 10:45+01', 20)
  returning id as b2 \gset
insert into public.booking_services (booking_id, position, service_id, price)
  values (:'b2'::uuid, 1, :'haircut'::uuid, 20);

-- other salon's owner
select tests.as_user(:'other'::uuid);
select public.create_salon('Other Salon', 'Mostar', 'Ulica 1', '036 1') as osalon \gset

-- ------------------------------------------------------------- reads
select tests.as_user(:'owner'::uuid);
select is((select count(*)::int from public.bookings), 2, 'owner sees all salon bookings');
select is((select count(*)::int from public.booking_services), 2, 'owner sees booking services');
select is((select count(*)::int from public.booking_busy), 4, 'owner sees busy rows');

select tests.as_user(:'amra_user'::uuid);
select is((select count(*)::int from public.bookings), 2, 'staff member sees salon bookings');
select is((select count(*)::int from public.booking_busy), 4, 'staff member sees busy rows');

select tests.as_user(:'ana'::uuid);
select is((select array_agg(id) from public.bookings), array[:'b2'::uuid], 'client sees only own booking');
select is((select count(*)::int from public.booking_services), 1, 'client sees own booking services only');
select is((select count(*)::int from public.booking_busy), 0, 'client sees no busy rows');

select tests.as_user(:'other'::uuid);
select is((select count(*)::int from public.bookings), 0, 'other salon owner sees no bookings');
select is((select count(*)::int from public.booking_services)
        + (select count(*)::int from public.booking_busy), 0, 'other owner sees no services or busy');

select tests.as_anon();
select throws_ok('select count(*) from public.bookings', '42501', null, 'anon cannot read bookings');
select throws_ok('select count(*) from public.booking_busy', '42501', null, 'anon cannot read busy');

-- ------------------------------------------------- no direct writes
select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$insert into public.bookings (salon_id, staff_id, salon_client_id, source, starts_at, ends_at, total_price)
  values (%L, %L, %L, 'manual', now(), now() + interval '1 hour', 1)$q$, :'salon', :'amra', :'sc'),
  '42501', null, 'owner cannot insert bookings');
select throws_ok(format($q$update public.bookings set status = 'cancelled' where id = %L$q$, :'b1'),
  '42501', null, 'owner cannot update bookings');
select throws_ok(format($q$delete from public.booking_busy where booking_id = %L$q$, :'b1'),
  '42501', null, 'owner cannot delete busy rows');
select throws_ok(format($q$insert into public.booking_services (booking_id, position, service_id, price)
  values (%L, 9, %L, 1)$q$, :'b1', :'haircut'),
  '42501', null, 'owner cannot insert booking_services');

select * from finish();
rollback;
