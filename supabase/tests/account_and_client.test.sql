begin;
select plan(11);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.create_user('cec@test.ba', 'Cec', '061 555 666') as cec \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as t0900 \gset
select (tests.next_monday() + time '11:00') at time zone 'Europe/Sarajevo' as t1100 \gset

-- saved salons are private
select tests.as_user(:'ben'::uuid);
insert into public.favourites (salon_id) values (:'salon'::uuid);
select is((select count(*)::int from public.favourites), 1, 'a client saves a salon');
select tests.as_user(:'cec'::uuid);
select is((select count(*)::int from public.favourites), 0, 'and nobody else sees it');
select throws_ok(format($q$insert into public.favourites (user_id, salon_id) values (%L, %L)$q$, :'ben', :'salon'),
  '42501', null, 'nor saves for them');
select tests.as_postgres();

-- moving your own appointment
select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'t0900'::timestamptz) as booking \gset
select tests.as_user(:'cec'::uuid);
select throws_ok(format($q$select public.client_move_booking(%L, %L)$q$, :'booking', :'t1100'),
  'P0001', 'not_allowed', 'only your own appointment');
select tests.as_user(:'ben'::uuid);
select lives_ok(format($q$select public.client_move_booking(%L, %L)$q$, :'booking', :'t1100'), 'moved');
select is((select starts_at from public.bookings where id = :'booking'::uuid), :'t1100'::timestamptz, 'to the new time');
select tests.as_postgres();

-- deleting an account
select tests.as_user(:'owner'::uuid);
select throws_ok($q$select public.delete_my_account()$q$, 'P0001', 'owns_salon', 'an owner keeps the account');
select tests.as_user(:'ben'::uuid);
select lives_ok($q$select public.delete_my_account()$q$, 'a client deletes theirs');
select tests.as_postgres();
select is((select count(*)::int from auth.users where id = :'ben'::uuid), 0, 'the user is gone');
select is((select status from public.bookings where id = :'booking'::uuid), 'cancelled', 'the coming appointment is cancelled');
select is((select count(*)::int from public.salon_clients where phone = public.normalize_phone('061 333 444')), 0, 'the salon keeps no number');
select * from finish();
rollback;
