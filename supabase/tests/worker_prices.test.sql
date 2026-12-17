begin;
select plan(9);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as mon0900 \gset
select (tests.next_monday() + time '11:00') at time zone 'Europe/Sarajevo' as mon1100 \gset
select (tests.next_monday() + time '13:00') at time zone 'Europe/Sarajevo' as mon1300 \gset

-- only the owner sets who charges what
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.set_service_staff(%L, array[%L]::uuid[], array[50]::numeric[])$q$, :'haircut', :'amra'),
  'P0001', 'not_allowed', 'only the owner sets worker prices');
select tests.as_postgres();

select tests.as_user(:'owner'::uuid);
select public.set_service_staff(:'haircut'::uuid, array[:'amra', :'lejla']::uuid[], array[35, null]::numeric[]);
select tests.as_postgres();
select is((select price from public.staff_services where staff_id = :'amra'::uuid and service_id = :'haircut'::uuid), 35.00, 'the worker price is saved');
select is((select price from public.staff_services where staff_id = :'lejla'::uuid and service_id = :'haircut'::uuid), null, 'no price means the service price');

-- a salon on one price for everyone ignores worker prices
select is((select private.service_price(:'haircut'::uuid, :'amra'::uuid)), 20.00, 'on one price for everyone the worker price is ignored');

-- on worker prices the booking is charged at the chosen worker's price
update public.salons set price_mode = 'worker' where id = :'salon'::uuid;
select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'mon0900'::timestamptz) as dear \gset
select is((select total_price from public.bookings where id = :'dear'::uuid), 35.00, 'the dearer worker charges their price');
select public.create_booking(:'salon'::uuid, :'lejla'::uuid, array[:'haircut']::uuid[], :'mon1100'::timestamptz) as plain \gset
select is((select total_price from public.bookings where id = :'plain'::uuid), 20.00, 'the other charges the service price');
select is((select total from public.quote_booking(:'salon'::uuid, array[:'haircut']::uuid[], :'mon1300'::timestamptz, :'amra'::uuid)), 35.00, 'the quote follows the worker');
select tests.as_postgres();

-- back to one price: the worker price is kept but not used
update public.salons set price_mode = 'salon' where id = :'salon'::uuid;
select is((select private.service_price(:'haircut'::uuid, :'amra'::uuid)), 20.00, 'switching back charges the service price');
update public.salons set price_mode = 'worker' where id = :'salon'::uuid;

-- changing who does the service from the worker's page keeps the price
select tests.as_user(:'owner'::uuid);
select public.set_staff_services(:'amra'::uuid, array[:'haircut']::uuid[]);
select tests.as_postgres();
select is((select price from public.staff_services where staff_id = :'amra'::uuid and service_id = :'haircut'::uuid), 35.00, 'the price survives editing the worker');

select * from finish();
rollback;
