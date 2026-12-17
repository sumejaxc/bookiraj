begin;
select plan(14);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.next_monday() as mon \gset
select (:'mon'::date + time '10:00') at time zone 'Europe/Sarajevo' as t1000,
       (:'mon'::date + time '12:00') at time zone 'Europe/Sarajevo' as t1200 \gset

select tests.as_user(:'owner'::uuid);
select public.create_manual_booking(:'salon', :'amra', array[:'haircut']::uuid[], :'t1000', 'Dino', '061 111 222') as b1 \gset
select public.create_manual_booking(:'salon', :'amra', array[:'haircut']::uuid[], :'t1200', 'Dino', '061 111 222') as b2 \gset
select tests.as_postgres();

select ok(not has_function_privilege('anon', 'public.set_no_show(uuid, boolean)', 'execute'), 'anon cannot execute set_no_show');
select ok(has_function_privilege('authenticated', 'public.set_no_show(uuid, boolean)', 'execute'), 'authenticated can execute set_no_show');

-- It has not happened yet, so it cannot have been missed.
select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.set_no_show(%L, true)$q$, :'b1'), 'P0001', 'not_allowed', 'a future booking cannot be a no-show');
select tests.as_postgres();

-- Move the first booking into the past.
update public.bookings set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' where id = :'b1'::uuid;

select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.set_no_show(%L, true)$q$, :'b1'), 'P0001', 'not_allowed', 'a stranger cannot mark a no-show');
select tests.as_postgres();

select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$select public.set_no_show(%L, true)$q$, :'b1'), 'any hairdresser of the salon can mark a no-show');
select tests.as_postgres();
select ok((select no_show_at is not null from public.bookings where id = :'b1'::uuid), 'the booking is marked');
select is((select status from public.bookings where id = :'b1'::uuid), 'confirmed', 'it stays confirmed');

select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$select public.set_no_show(%L, false)$q$, :'b1'), 'the mark can be undone');
select tests.as_postgres();
select ok((select no_show_at is null from public.bookings where id = :'b1'::uuid), 'the mark is gone');

-- A no-show is not a visit and brings no income.
select tests.as_user(:'owner'::uuid);
select is((select visits from public.client_list(:'salon') where full_name = 'Dino'), 1, 'a kept visit counts');
select public.set_no_show(:'b1'::uuid, true);
select is((select visits from public.client_list(:'salon') where full_name = 'Dino'), 0, 'a no-show is not a visit');
select is((select spent from public.client_list(:'salon') where full_name = 'Dino'), 0::numeric, 'and brings no spending');
select is((select coalesce(sum(income), 0) from public.salon_stats(:'salon', now() - interval '1 day', now() + interval '1 day')), 0::numeric, 'nor income in the statistics');
select tests.as_postgres();

-- A cancelled booking is not a no-show.
select tests.as_user(:'owner'::uuid);
select public.cancel_booking(:'b2'::uuid);
select throws_ok(format($q$select public.set_no_show(%L, true)$q$, :'b2'), 'P0001', 'not_allowed', 'a cancelled booking cannot be a no-show');
select tests.as_postgres();

select * from finish();
rollback;
