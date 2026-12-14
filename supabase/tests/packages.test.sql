begin;
select plan(9);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as t0900 \gset

select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.save_package(%L, 'Deal', '', 10, array[%L, %L]::uuid[])$q$, :'salon', :'haircut', :'fringe'),
  'P0001', 'not_allowed', 'only the owner makes packages');
select tests.as_postgres();

select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.save_package(%L, 'One', '', 10, array[%L]::uuid[])$q$, :'salon', :'haircut'),
  'P0001', 'not_allowed', 'a package needs two services');
select public.save_package(:'salon'::uuid, 'Deal', '', 25, array[:'haircut', :'fringe']::uuid[]) as pkg \gset
select is((select count(*)::int from public.package_services where package_id = :'pkg'::uuid), 2, 'services saved');
select tests.as_postgres();

select tests.as_user(:'ben'::uuid);
select public.create_package_booking(:'pkg'::uuid, :'amra'::uuid, :'t0900'::timestamptz) as booking \gset
select is((select total_price from public.bookings where id = :'booking'::uuid), 25.00, 'package price charged');
select is((select count(*)::int from public.booking_services where booking_id = :'booking'::uuid), 2, 'both services booked');
update public.packages set active = false where id = :'pkg'::uuid;
select tests.as_postgres();
select ok((select active from public.packages where id = :'pkg'::uuid), 'a client cannot switch a package off');

-- The same two services picked one by one get the package price too.
select (tests.next_monday() + time '11:00') at time zone 'Europe/Sarajevo' as t1100 \gset
select (tests.next_monday() + time '13:00') at time zone 'Europe/Sarajevo' as t1300 \gset
select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'fringe', :'haircut']::uuid[], :'t1100'::timestamptz) as picked \gset
select is((select total_price from public.bookings where id = :'picked'::uuid), 25.00, 'services picked separately get the deal');
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'t1300'::timestamptz) as alone \gset
select is((select total_price from public.bookings where id = :'alone'::uuid),
  (select price from public.services where id = :'haircut'::uuid), 'one of them alone does not');
select tests.as_postgres();

update public.packages set active = false where id = :'pkg'::uuid;
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.create_package_booking(%L, %L, %L)$q$, :'pkg', :'amra', :'t0900'),
  'P0001', 'staff_cannot_do_service', 'a removed package cannot be booked');
select tests.as_postgres();

select * from finish();
rollback;
