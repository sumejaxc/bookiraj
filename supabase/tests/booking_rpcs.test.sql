begin;
select plan(76);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'colouring')::uuid as colouring,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset

select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.create_user('badphone@test.ba', 'Bad Phone', '12') as badphone \gset
select tests.create_user('noprofile@test.ba', 'No Profile') as noprofile \gset
delete from public.profiles where id = :'noprofile'::uuid;

-- Local Europe/Sarajevo times on next Monday, and relative ones.
select tests.next_monday() as mon \gset
select (:'mon'::date + time '09:00') at time zone 'Europe/Sarajevo' as t0900,
       (:'mon'::date + time '10:00') at time zone 'Europe/Sarajevo' as t1000,
       (:'mon'::date + time '11:00') at time zone 'Europe/Sarajevo' as t1100,
       (:'mon'::date + time '12:00') at time zone 'Europe/Sarajevo' as t1200,
       (:'mon'::date + time '13:00') at time zone 'Europe/Sarajevo' as t1300,
       (:'mon'::date + time '13:15') at time zone 'Europe/Sarajevo' as t1315,
       (:'mon'::date + time '16:30') at time zone 'Europe/Sarajevo' as t1630,
       (:'mon'::date + time '18:00') at time zone 'Europe/Sarajevo' as t1800,
       ((current_date + 40) + time '10:00') at time zone 'Europe/Sarajevo' as far,
       now() + interval '30 minutes' as soon,
       -- a slot on the 15-minute grid that was free when shown but is now
       -- inside the 60-minute notice
       date_bin('15 minutes', now() + interval '45 minutes',
                timestamptz '2000-01-01 00:00Z') as stale \gset

-- ------------------------------------------------------------ permissions
select ok(not has_function_privilege('anon',
  'public.create_booking(uuid, uuid, uuid[], timestamptz)', 'execute'),
  'anon cannot execute create_booking');
select ok(not has_function_privilege('anon',
  'public.create_manual_booking(uuid, uuid, uuid[], timestamptz, text, text)', 'execute'),
  'anon cannot execute create_manual_booking');
select ok(not has_function_privilege('anon',
  'public.cancel_booking(uuid)', 'execute'),
  'anon cannot execute cancel_booking');
select ok(not has_function_privilege('anon',
  'public.move_booking(uuid, uuid, timestamptz)', 'execute'),
  'anon cannot execute move_booking');
select ok(has_function_privilege('authenticated',
  'public.create_booking(uuid, uuid, uuid[], timestamptz)', 'execute'),
  'authenticated can execute create_booking');
select ok(has_function_privilege('authenticated',
  'public.create_manual_booking(uuid, uuid, uuid[], timestamptz, text, text)', 'execute'),
  'authenticated can execute create_manual_booking');
select ok(has_function_privilege('authenticated',
  'public.cancel_booking(uuid)', 'execute'),
  'authenticated can execute cancel_booking');
select ok(has_function_privilege('authenticated',
  'public.move_booking(uuid, uuid, timestamptz)', 'execute'),
  'authenticated can execute move_booking');
select is((select count(*)::int from pg_proc where oid in (
    'public.create_booking(uuid, uuid, uuid[], timestamptz)'::regprocedure,
    'public.create_manual_booking(uuid, uuid, uuid[], timestamptz, text, text)'::regprocedure,
    'public.cancel_booking(uuid)'::regprocedure,
    'public.move_booking(uuid, uuid, timestamptz)'::regprocedure)
    and prosecdef and proconfig = array['search_path=""']),
  4, 'all four RPCs are security definer with an empty search_path');

select tests.as_anon();
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'t1000'),
  '42501', null, 'anon is refused calling create_booking');
select tests.as_postgres();

-- ------------------------------------------- manual history stays hidden
-- Amra enters a booking by hand before Ana has an account.
select tests.as_user(:'amra_user'::uuid);
select public.create_manual_booking(:'salon'::uuid, :'amra'::uuid,
  array[:'haircut']::uuid[], :'t0900', 'Ana H.', '061 111 222') as m1 \gset
select tests.as_postgres();
select is((select (source, client_user_id, created_by)::text from public.bookings where id = :'m1'::uuid),
  ('manual', null::uuid, :'amra_user'::uuid)::text,
  'manual booking: source manual, no linked user, created by Amra');

select tests.create_user('ana@test.ba', 'Ana Hodžić', '+387 61 111 222') as ana \gset

-- Ana books a haircut with Amra at 10:00 in the app.
select tests.as_user(:'ana'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid,
  array[:'haircut']::uuid[], :'t1000') as a1 \gset
select tests.as_postgres();
select is((select (source, status, client_user_id, created_by, total_price)::text
             from public.bookings where id = :'a1'::uuid),
  ('app', 'confirmed', :'ana'::uuid, :'ana'::uuid, 20.00::numeric(8,2))::text,
  'app booking: source app, confirmed, client and creator Ana, total 20.00');
select is((select ends_at from public.bookings where id = :'a1'::uuid),
  :'t1000'::timestamptz + interval '45 minutes', 'app booking ends after 45 minutes');
select is((select array_agg(period) from public.booking_busy where booking_id = :'a1'::uuid),
  array[tstzrange(:'t1000'::timestamptz, :'t1000'::timestamptz + interval '45 minutes', '[)')],
  'app booking holds Amra 10:00–10:45');
select is((select count(*)::int from public.salon_clients
            where salon_id = :'salon'::uuid and phone = '+38761111222'),
  1, 'the salon has one client record for that phone');
select is((select user_id from public.salon_clients
            where salon_id = :'salon'::uuid and phone = '+38761111222'),
  :'ana'::uuid, 'that client record is now linked to Ana');
select is((select salon_client_id from public.bookings where id = :'a1'::uuid),
  (select salon_client_id from public.bookings where id = :'m1'::uuid),
  'both bookings point at the same client record');
select is((select client_user_id from public.bookings where id = :'m1'::uuid),
  null::uuid, 'the earlier manual booking stays unlinked');

select tests.as_user(:'ana'::uuid);
select is((select count(*)::int from public.bookings), 1, 'Ana sees exactly one booking');
select is((select id from public.bookings), :'a1'::uuid, 'and it is her own app booking');
select is((select count(*)::int from public.booking_services where booking_id = :'m1'::uuid),
  0, 'Ana cannot see the services of the earlier manual booking');
select is((select count(*)::int from public.salon_clients), 0, 'Ana cannot see salon client records');

-- A new manual booking for the same phone (typed differently) is Ana's.
select tests.as_user(:'amra_user'::uuid);
select public.create_manual_booking(:'salon'::uuid, :'amra'::uuid,
  array[:'haircut']::uuid[], :'t1100', 'Ana H.', '061/111-222') as m2 \gset
select tests.as_postgres();
select is((select client_user_id from public.bookings where id = :'m2'::uuid),
  :'ana'::uuid, 'a later manual booking is linked to Ana');
select is((select count(*)::int from public.salon_clients
            where salon_id = :'salon'::uuid and phone = '+38761111222'),
  1, 'still one client record for that phone');
select tests.as_user(:'ana'::uuid);
select is((select count(*)::int from public.bookings), 2, 'Ana now sees two bookings');
select ok(not exists (select 1 from public.bookings where id = :'m1'::uuid),
  'the pre-account manual booking is still hidden from Ana');
select tests.as_postgres();

-- ------------------------------------------------------- create_booking
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'t1000'),
  'P0001', 'slot_taken', 'Ben cannot take Amra at 10:00');

select tests.as_user(:'ana'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid,
  array[:'colouring', :'haircut']::uuid[], :'t1200') as a2 \gset
select tests.as_postgres();
select is((select total_price from public.bookings where id = :'a2'::uuid),
  100.00::numeric(8,2), 'colouring + haircut costs 100.00');
select is((select array_agg((position, service_id, price)::text order by position)
             from public.booking_services where booking_id = :'a2'::uuid),
  array[(1, :'colouring'::uuid, 80.00::numeric(8,2))::text,
        (2, :'haircut'::uuid, 20.00::numeric(8,2))::text],
  'services and prices are copied in order');
select is((select ends_at from public.bookings where id = :'a2'::uuid),
  :'t1200'::timestamptz + interval '125 minutes', 'colouring + haircut ends at 14:05');
select is((select array_agg(period order by lower(period)) from public.booking_busy
            where booking_id = :'a2'::uuid),
  array[tstzrange(:'t1200'::timestamptz, :'t1200'::timestamptz + interval '30 minutes', '[)'),
        tstzrange(:'t1300'::timestamptz, :'t1200'::timestamptz + interval '125 minutes', '[)')],
  'Amra is free during the colour wait');

select tests.as_user(:'ana'::uuid);
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'t1630'),
  'P0001', 'outside_hours', 'a haircut at 16:30 runs past closing');
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'lejla', :'fringe', :'t1000'),
  'P0001', 'staff_cannot_do_service', 'Lejla does not do fringes');
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'soon'),
  'P0001', 'too_soon', 'now + 30 minutes is too soon');
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'far'),
  'P0001', 'too_far', '40 days ahead is too far');
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'stale'),
  'P0001', 'too_soon', 'a stale slot now inside the notice period is too soon');

select tests.as_user(:'badphone'::uuid);
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'t1630'),
  'P0001', 'invalid_phone', 'a profile phone that does not normalize is invalid_phone');
select tests.as_user(:'noprofile'::uuid);
select throws_ok(format($q$select public.create_booking(%L, %L, array[%L]::uuid[], %L)$q$,
  :'salon', :'amra', :'haircut', :'t1630'),
  'P0001', 'not_allowed', 'a user without a profile cannot book');
select tests.as_postgres();
-- A concurrent booking that slips past the check hits the exclusion
-- constraint, which is reported as slot_taken (simulated by writing straight
-- through the helper that runs after the check).
select throws_ok(format($q$select private.insert_booking(%L, %L, array[%L]::uuid[], %L,
  (select salon_client_id from public.bookings where id = %L), null, 'app')$q$,
  :'salon', :'amra', :'haircut', :'t1000', :'a1'),
  'P0001', 'slot_taken', 'an exclusion violation becomes slot_taken');
select is((select count(*)::int from public.salon_clients
            where user_id in (:'badphone'::uuid, :'noprofile'::uuid)),
  0, 'refused bookings leave no client records');

-- ------------------------------------------------ create_manual_booking
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '062 555 666')$q$, :'salon', :'amra', :'haircut', :'t1800'),
  'Amra may book by hand outside working hours');
select lives_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '062 555 666')$q$, :'salon', :'amra', :'haircut', :'soon'),
  'Amra may book by hand inside the notice period');
select lives_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '062 555 666')$q$, :'salon', :'amra', :'haircut', :'far'),
  'Amra may book by hand beyond the horizon');
select throws_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '062 555 666')$q$, :'salon', :'amra', :'haircut', :'t1000'),
  'P0001', 'slot_taken', 'manual bookings still cannot overlap');
select throws_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '062 555 666')$q$, :'salon', :'lejla', :'fringe', :'t0900'),
  'P0001', 'staff_cannot_do_service', 'manual bookings still check the service');
select throws_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Walk In', '12')$q$, :'salon', :'lejla', :'haircut', :'t0900'),
  'P0001', 'invalid_phone', 'manual booking with a phone that does not normalize');
select tests.as_postgres();
select is((select count(*)::int from public.salon_clients
            where salon_id = :'salon'::uuid and phone = '+38762555666'),
  1, 'repeat walk-ins share one client record');
select is((select count(*)::int from public.bookings
            where salon_id = :'salon'::uuid and source = 'manual' and created_by = :'amra_user'::uuid),
  5, 'Amra created five manual bookings');

select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Owner Guest', '063 777 888')$q$, :'salon', :'lejla', :'haircut', :'t0900'),
  'the owner may book by hand');
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.create_manual_booking(%L, %L, array[%L]::uuid[], %L,
  'Ben', '061 333 444')$q$, :'salon', :'lejla', :'haircut', :'t1300'),
  'P0001', 'not_allowed', 'Ben is not a member and cannot book by hand');
select tests.as_postgres();

-- ------------------------------------------------------------ cancelling
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.cancel_booking(%L)$q$, :'a2'),
  'P0001', 'not_allowed', 'Ben cannot cancel Ana''s booking');
select throws_ok(format($q$select public.cancel_booking(%L)$q$, gen_random_uuid()),
  'P0001', 'not_allowed', 'cancelling an unknown booking is not_allowed');
select tests.as_postgres();
select is((select status from public.bookings where id = :'a2'::uuid),
  'confirmed', 'Ana''s booking is untouched');

select tests.as_user(:'ana'::uuid);
select lives_ok(format($q$select public.cancel_booking(%L)$q$, :'a1'),
  'Ana cancels her 10:00 booking');
select tests.as_postgres();
select is((select (status, cancelled_by)::text from public.bookings where id = :'a1'::uuid),
  ('cancelled', :'ana'::uuid)::text, 'status cancelled, cancelled by Ana');
select ok((select cancelled_at is not null from public.bookings where id = :'a1'::uuid),
  'cancelled_at is set');
select is((select count(*)::int from public.booking_busy where booking_id = :'a1'::uuid),
  0, 'the busy rows are gone');
select cancelled_at as a1_cancelled_at from public.bookings where id = :'a1'::uuid \gset

select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid,
  array[:'haircut']::uuid[], :'t1000') as b1 \gset
select tests.as_postgres();
select is((select (staff_id, starts_at, client_user_id)::text from public.bookings where id = :'b1'::uuid),
  (:'amra'::uuid, :'t1000'::timestamptz, :'ben'::uuid)::text, 'Ben now gets Amra at 10:00');

-- Cancelling an already cancelled booking is a no-op.
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.cancel_booking(%L)$q$, :'a1'),
  'cancelling again is a no-op');
select tests.as_postgres();
select is((select (status, cancelled_by, cancelled_at)::text from public.bookings where id = :'a1'::uuid),
  ('cancelled', :'ana'::uuid, :'a1_cancelled_at'::timestamptz)::text,
  'the first cancellation is kept');

-- A booking an hour away is inside the 120-minute cut-off.
insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source,
                             starts_at, ends_at, total_price, created_by)
select :'salon'::uuid, :'lejla'::uuid, sc.id, :'ana'::uuid, 'app',
       now() + interval '1 hour', now() + interval '105 minutes', 20.00, :'ana'::uuid
  from public.salon_clients sc
 where sc.salon_id = :'salon'::uuid and sc.user_id = :'ana'::uuid
returning id as late \gset
insert into public.booking_services (booking_id, position, service_id, price)
  values (:'late'::uuid, 1, :'haircut'::uuid, 20.00);
insert into public.booking_busy (booking_id, staff_id, period)
  values (:'late'::uuid, :'lejla'::uuid,
          tstzrange(now() + interval '1 hour', now() + interval '105 minutes', '[)'));

select tests.as_user(:'ana'::uuid);
select throws_ok(format($q$select public.cancel_booking(%L)$q$, :'late'),
  'P0001', 'cancel_too_late', 'Ana cannot cancel inside the cut-off');
select tests.as_postgres();
select is((select status from public.bookings where id = :'late'::uuid),
  'confirmed', 'the late booking is still confirmed');
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.cancel_booking(%L)$q$, :'late'),
  'Amra can cancel inside the cut-off');
select tests.as_postgres();
select is((select (status, cancelled_by)::text from public.bookings where id = :'late'::uuid),
  ('cancelled', :'amra_user'::uuid)::text, 'cancelled by Amra');
select is((select count(*)::int from public.booking_busy where booking_id = :'late'::uuid),
  0, 'the late booking''s busy rows are gone');

-- ---------------------------------------------------------------- moving
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'b1', :'lejla', :'t1300'),
  'Amra moves Ben''s booking to Lejla at 13:00');
select tests.as_postgres();
select is((select (staff_id, starts_at, ends_at)::text from public.bookings where id = :'b1'::uuid),
  (:'lejla'::uuid, :'t1300'::timestamptz, :'t1300'::timestamptz + interval '45 minutes')::text,
  'the booking is now Lejla 13:00–13:45');
select is((select array_agg((staff_id, period)::text) from public.booking_busy where booking_id = :'b1'::uuid),
  array[(:'lejla'::uuid,
         tstzrange(:'t1300'::timestamptz, :'t1300'::timestamptz + interval '45 minutes', '[)'))::text],
  'the busy rows moved with it');

select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'b1', :'amra', :'t1100'),
  'P0001', 'slot_taken', 'moving onto an existing booking is slot_taken');
select tests.as_postgres();
select is((select (staff_id, starts_at)::text from public.bookings where id = :'b1'::uuid),
  (:'lejla'::uuid, :'t1300'::timestamptz)::text, 'a refused move leaves the booking in place');
select is((select count(*)::int from public.booking_busy where booking_id = :'b1'::uuid),
  1, 'a refused move keeps the busy rows');

select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'b1', :'lejla', :'t1315'),
  'a booking can move over its own old time');
select throws_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'a2', :'lejla', :'t0900'),
  'P0001', 'staff_cannot_do_service', 'Lejla cannot take a colouring booking');
select throws_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'a1', :'amra', :'t1630'),
  'P0001', 'not_allowed', 'a cancelled booking cannot be moved');

select tests.as_user(:'ana'::uuid);
select throws_ok(format($q$select public.move_booking(%L, %L, %L)$q$, :'a2', :'amra', :'t1630'),
  'P0001', 'not_allowed', 'Ana cannot move her own booking');
select tests.as_postgres();
select is((select starts_at from public.bookings where id = :'a2'::uuid),
  :'t1200'::timestamptz, 'Ana''s booking did not move');

select * from finish();
rollback;
