begin;
select plan(22);

select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user \gset
select public.create_salon('Other salon', 'Mostar', null, null) as osalon
  from (select tests.as_user(:'other'::uuid)) _ \gset
select tests.as_postgres();
-- Storage blocks direct deletes unless this flag is set; the RLS policy is what we test.
select set_config('storage.allow_delete_query', 'true', true);

-- ---------------------------------------------------------------- bucket
select is((select public from storage.buckets where id = 'salon-photos'), true,
  'salon-photos bucket exists and is public');

-- Seed a photo row and a stored object as postgres.
insert into public.salon_photos (salon_id, path, position)
  values (:'salon'::uuid, :'salon' || '/gallery/seed.jpg', 0) returning id as photo \gset
insert into storage.objects (bucket_id, name, owner)
  values ('salon-photos', :'salon' || '/gallery/seed.jpg', null);

-- ----------------------------------------------------------- salon_photos
select tests.as_anon();
select is((select count(*)::int from public.salon_photos), 1, 'anon can read salon_photos');
select throws_ok(format($q$insert into public.salon_photos (salon_id, path) values (%L, 'x')$q$, :'salon'),
  '42501', null, 'anon cannot insert salon_photos');

select tests.as_user(:'other'::uuid);
select is((select count(*)::int from public.salon_photos), 1, 'signed-in user can read salon_photos');
select throws_ok(format($q$insert into public.salon_photos (salon_id, path) values (%L, 'x')$q$, :'salon'),
  '42501', null, 'another salon''s owner cannot insert salon_photos');
with u as (update public.salon_photos set position = 9 where id = :'photo'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update salon_photos');
with d as (delete from public.salon_photos where id = :'photo'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete salon_photos');

select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($q$insert into public.salon_photos (salon_id, path) values (%L, 'x')$q$, :'salon'),
  '42501', null, 'staff cannot insert salon_photos');
with d as (delete from public.salon_photos where id = :'photo'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot delete salon_photos');

select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$insert into public.salon_photos (salon_id, path, position) values (%L, %L, 1)$q$,
  :'salon', :'salon' || '/gallery/two.jpg'), 'owner can insert salon_photos');
with u as (update public.salon_photos set position = 5 where id = :'photo'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update salon_photos');
with d as (delete from public.salon_photos where path like '%/two.jpg' returning 1)
select is((select count(*)::int from d), 1, 'owner can delete salon_photos');

-- ---------------------------------------------------------------- storage
select tests.as_anon();
select is((select count(*)::int from storage.objects where bucket_id = 'salon-photos'), 1,
  'anon can read salon-photos objects');
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'salon' || '/gallery/anon.jpg'), '42501', null, 'anon cannot upload');

select tests.as_user(:'other'::uuid);
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'salon' || '/gallery/x.jpg'), '42501', null, 'another salon''s owner cannot upload to this salon');
with d as (delete from storage.objects where bucket_id = 'salon-photos'
           and name = :'salon' || '/gallery/seed.jpg' returning 1)
select is((select count(*)::int from d), 0, 'another salon''s owner cannot delete this salon''s object');
select lives_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'osalon' || '/gallery/x.jpg'), 'owner can upload to their own salon folder');

select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'salon' || '/staff/x.jpg'), '42501', null, 'staff member cannot upload');

select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'salon' || '/gallery/x.jpg'), 'owner can upload to {salon}/gallery/x.jpg');
select lives_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', %L)$q$,
  :'salon' || '/staff/x.jpg'), 'owner can upload to {salon}/staff/x.jpg');
with d as (delete from storage.objects where bucket_id = 'salon-photos'
           and name = :'salon' || '/gallery/x.jpg' returning 1)
select is((select count(*)::int from d), 1, 'owner can delete own object');
select throws_ok(format($q$insert into storage.objects (bucket_id, name) values ('salon-photos', 'not-a-uuid/x.jpg')$q$),
  null, null, 'non-uuid folder is rejected');

select * from finish();
rollback;
