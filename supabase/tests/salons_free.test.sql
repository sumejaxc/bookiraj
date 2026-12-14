begin;
select plan(3);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon \gset
-- A day next week the fixture staff work on, and one far past the booking horizon.
select (current_date + 3650) as far \gset

select tests.as_anon();
select lives_ok('select public.salons_with_free_time(current_date + 7)', 'anyone can search free times');
select is((select count(*)::int from public.salons_with_free_time(:'far'::date)), 0, 'nothing beyond the horizon');
select is((select count(*)::int from public.salons_with_free_time(current_date + 7, '02:00', '03:00')), 0, 'nothing at night');
select * from finish();
rollback;
