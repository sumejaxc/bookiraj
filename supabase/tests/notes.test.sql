begin;
select plan(3);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.create_user('eve@test.ba', 'Eve', '061 555 666') as eve \gset
select (tests.next_monday() + time '09:00') at time zone 'Europe/Sarajevo' as t0900 \gset

select tests.as_user(:'ben'::uuid);
select public.create_booking(:'salon'::uuid, :'amra'::uuid, array[:'haircut']::uuid[], :'t0900'::timestamptz) as booking \gset
select public.set_booking_note(:'booking'::uuid, '  kratko sa strane  ');
select is((select note from public.bookings where id = :'booking'::uuid), 'kratko sa strane', 'the client leaves a note');
select tests.as_user(:'eve'::uuid);
select throws_ok(format($q$select public.set_booking_note(%L, 'x')$q$, :'booking'), 'P0001', 'not_allowed', 'not on someone else''s booking');
select throws_ok(format($q$select public.create_review(%L, 5, null, 5)$q$, :'booking'), 'P0001', 'not_allowed', 'no review of someone else''s visit');
select tests.as_postgres();
select * from finish();
rollback;
