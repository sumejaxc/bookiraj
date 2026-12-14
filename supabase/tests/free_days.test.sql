begin;
select plan(3);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.next_monday() as mon \gset

select tests.as_anon();
select ok((select free > 0 from public.get_free_days(:'salon'::uuid, array[:'haircut']::uuid[], :'mon'::date, 1)), 'a working day has free times');
select is(
  (select free from public.get_free_days(:'salon'::uuid, array[:'haircut']::uuid[], :'mon'::date, 1)),
  (select count(distinct starts_at)::int from public.get_available_slots(:'salon'::uuid, array[:'haircut']::uuid[], :'mon'::date)),
  'counts each start once');
select is((select count(*)::int from public.get_free_days(:'salon'::uuid, array[:'haircut']::uuid[], current_date + 3650, 5)), 0, 'nothing beyond the horizon');
select * from finish();
rollback;
