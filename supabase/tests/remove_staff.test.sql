begin;
select plan(5);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as t0900 \gset

select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.remove_staff(%L)$q$, :'amra'), 'P0001', 'not_allowed', 'only the owner removes a worker');
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'t0900'::timestamptz) as booking \gset
select tests.as_postgres();

select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.remove_staff(%L)$q$, :'amra'), 'P0001', 'staff_has_bookings', 'not while appointments are coming');
select public.cancel_booking(:'booking'::uuid);
select lives_ok(format($q$select public.remove_staff(%L)$q$, :'amra'), 'removed once there are none');
select tests.as_postgres();
select ok(not (select active from public.staff where id = :'amra'::uuid), 'switched off, not deleted');
select is((select count(*)::int from public.salon_members where salon_id = :'salon'::uuid and user_id = :'amra_user'::uuid and role = 'staff'), 0,
  'their account lost access');
select * from finish();
rollback;
