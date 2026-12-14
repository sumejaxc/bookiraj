begin;
select plan(6);

select tests.create_user('ana@test.ba', 'Ana') as ana \gset
select tests.create_user('other@test.ba', 'Other') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon \gset

select is((select categories from public.salons where id = :'salon'::uuid), '{hair}'::text[], 'salons start as hair');
select throws_ok(format($q$update public.salons set categories = '{cars}' where id = %L$q$, :'salon'), '23514', null, 'unknown salon category refused');
select throws_ok(format($q$update public.salons set categories = '{}' where id = %L$q$, :'salon'), '23514', null, 'a salon needs a category');

select tests.as_user(:'ana'::uuid);
update public.profiles set interests = '{nails,hair}' where id = :'ana'::uuid;
select is((select interests from public.profiles where id = :'ana'::uuid), '{nails,hair}'::text[], 'own interests saved');
update public.profiles set interests = '{hair}' where id = :'other'::uuid;
select throws_ok(format($q$update public.profiles set interests = '{cars}' where id = %L$q$, :'ana'), '23514', null, 'unknown interest refused');
select tests.as_postgres();
select is((select interests from public.profiles where id = :'other'::uuid), null, 'cannot change someone else''s');

select * from finish();
rollback;
