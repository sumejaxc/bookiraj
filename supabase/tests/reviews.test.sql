begin;
select plan(9);

select tests.create_user('ana@test.ba', 'Ana Kovac') as ana \gset
select tests.create_user('other@test.ba', 'Other Person') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon \gset
select id as staff from public.staff where salon_id = :'salon'::uuid limit 1 \gset
insert into public.salon_clients (salon_id, user_id, full_name, phone)
  values (:'salon'::uuid, :'ana'::uuid, 'Ana Kovac', '+38761300300') returning id as client \gset
insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source, starts_at, ends_at, total_price, created_by)
  values (:'salon'::uuid, :'staff'::uuid, :'client'::uuid, :'ana'::uuid, 'app', now() - interval '2 days', now() - interval '2 days' + interval '1 hour', 25, :'ana'::uuid)
  returning id as past \gset
insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source, starts_at, ends_at, total_price, created_by)
  values (:'salon'::uuid, :'staff'::uuid, :'client'::uuid, :'ana'::uuid, 'app', now() + interval '2 days', now() + interval '2 days' + interval '1 hour', 25, :'ana'::uuid)
  returning id as future \gset

select tests.as_anon();
select throws_ok(format('select public.create_review(%L, 5)', :'past'), '42501', null, 'anon cannot review');
select tests.as_user(:'other'::uuid);
select throws_ok(format('select public.create_review(%L, 5)', :'past'), 'P0001', 'not_allowed', 'not someone else''s visit');
select tests.as_user(:'ana'::uuid);
select throws_ok(format('select public.create_review(%L, 5)', :'future'), 'P0001', 'not_allowed', 'not before the visit');
select lives_ok(format('select public.create_review(%L, 4, %L)', :'past', 'Super'), 'client reviews a past visit');
select throws_ok(format('select public.create_review(%L, 5)', :'past'), 'P0001', 'already_reviewed', 'one per visit');
select throws_ok(format($q$insert into public.reviews (salon_id, author_name, rating) values (%L, 'x', 5)$q$, :'salon'),
  '42501', null, 'no direct inserts');
select throws_ok('delete from public.reviews', '42501', null, 'no direct deletes');
select tests.as_anon();
select is((select author_name from public.reviews), 'Ana K.', 'public reads, with a shortened name');
select is((select rating::int from public.reviews), 4, 'rating stored');

select * from finish();
rollback;
