begin;
select plan(10);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.create_user('cleo@test.ba', 'Cleo', '061 555 666') as cleo \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as mon0900 \gset
select (tests.next_monday() + time '11:00') at time zone 'Europe/Sarajevo' as mon1100 \gset
select (tests.next_monday() + time '13:00') at time zone 'Europe/Sarajevo' as mon1300 \gset
select (tests.next_monday() + time '15:00') at time zone 'Europe/Sarajevo' as mon1500 \gset
select price as list from public.services where id = :'haircut'::uuid \gset

-- only the owner makes offers
select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$select public.save_promotion(%L, 'discount', 'X', 20, current_date, current_date + 30, null, null, null, null, '{}')$q$, :'salon'),
  'P0001', 'not_allowed', 'only the owner makes offers');
select tests.as_postgres();

-- Mondays before noon: 20% off the haircut only
select tests.as_user(:'owner'::uuid);
select public.save_promotion(:'salon'::uuid, 'discount', 'Monday mornings', 20, current_date, current_date + 60,
  array[1], time '08:00', time '12:00', null, array[:'haircut']::uuid[]) as promo \gset
select tests.as_postgres();

select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'mon0900'::timestamptz) as inside \gset
select is((select total_price from public.bookings where id = :'inside'::uuid), round(:'list'::numeric * 0.8, 2), 'inside the window the discount applies');
select is((select promotion_id from public.booking_services where booking_id = :'inside'::uuid), :'promo'::uuid, 'the booking remembers which offer');
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'mon1300'::timestamptz) as outside \gset
select is((select total_price from public.bookings where id = :'outside'::uuid), :'list'::numeric, 'outside the hours there is no discount');
select is((select total from public.quote_booking(:'salon'::uuid, array[:'haircut']::uuid[], :'mon1100'::timestamptz)), round(:'list'::numeric * 0.8, 2), 'the quote matches what will be charged');
select tests.as_postgres();

-- an exclusive offer: one place, app bookings only
select tests.as_user(:'owner'::uuid);
select public.save_promotion(:'salon'::uuid, 'exclusive', 'First one', 50, current_date, current_date + 60,
  null, time '14:00', time '16:00', 1, '{}') as excl \gset
select tests.as_postgres();

select tests.as_user(:'cleo'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'mon1500'::timestamptz) as first \gset
select is((select total_price from public.bookings where id = :'first'::uuid), round(:'list'::numeric * 0.5, 2), 'the exclusive offer applies');
select tests.as_postgres();
select is((select spots_left from public.salon_promotions(:'salon'::uuid) where id = :'excl'::uuid), 0, 'no places left');

select tests.as_user(:'ben'::uuid);
select (tests.next_monday() + time '15:30') at time zone 'Europe/Sarajevo' as mon1530 \gset
select is((select total from public.quote_booking(:'salon'::uuid, array[:'fringe']::uuid[], :'mon1530'::timestamptz)),
  (select price from public.services where id = :'fringe'::uuid), 'once the places are gone the price is back to normal');
select tests.as_postgres();

-- removing an offer keeps the old bookings' prices
select tests.as_user(:'owner'::uuid);
select public.remove_promotion(:'promo'::uuid);
select tests.as_postgres();
select is((select total_price from public.bookings where id = :'inside'::uuid), round(:'list'::numeric * 0.8, 2), 'a removed offer does not change old bookings');
select is((select count(*)::int from public.salon_promotions(:'salon'::uuid) where id = :'promo'::uuid), 0, 'a removed offer is no longer listed');

select * from finish();
rollback;
