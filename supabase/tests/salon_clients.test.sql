begin;
select plan(38);

select tests.create_user('ana@test.ba', 'Ana', '+387 61 111 222') as ana \gset
select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user \gset

-- ------------------------------------------------------ normalize_phone
select is(public.normalize_phone('061 123 456'), '+38761123456', 'local with spaces');
select is(public.normalize_phone('+387 61 123 456'), '+38761123456', 'international with plus');
select is(public.normalize_phone('00387 61 123 456'), '+38761123456', '00 prefix');
select is(public.normalize_phone('061/123-456'), '+38761123456', 'slash and dash');
select is(public.normalize_phone('+385 91 234 5678'), '+385912345678', 'other country kept');
select is(public.normalize_phone('abc'), null, 'garbage is null');
select is(public.normalize_phone('12345'), null, 'too short is null');
select is(public.normalize_phone(null), null, 'null is null');

-- other salon with its own owner
select tests.as_user(:'other'::uuid);
select public.create_salon('Other Salon', 'Mostar', 'Ulica 1', '036 1') as osalon \gset

-- ---------------------------------------------------- resolve_salon_client
select tests.as_postgres();
select private.resolve_salon_client(:'salon'::uuid, null, 'Ana (manual)', '061 111 222') as manual_id \gset
select is(private.resolve_salon_client(:'salon'::uuid, null, 'Ana again', '+387 61 111 222'),
  :'manual_id'::uuid, 'manual: same phone reuses row');
select is((select count(*)::int from public.salon_clients where salon_id = :'salon'::uuid), 1,
  'manual: still one row');
select is(private.resolve_salon_client(:'salon'::uuid, :'ana'::uuid, 'Ana', '+387 61 111 222'),
  :'manual_id'::uuid, 'user with same phone links manual record');
select is((select user_id from public.salon_clients where id = :'manual_id'::uuid), :'ana'::uuid,
  'record now linked to Ana');
select is(private.resolve_salon_client(:'salon'::uuid, :'ana'::uuid, 'Ana', '0 99 999 999'),
  :'manual_id'::uuid, 'existing (salon,user) row wins regardless of phone');
select is(private.resolve_salon_client(:'salon'::uuid, null, 'Ana', '061 111 222'),
  :'manual_id'::uuid, 'manual booking matches linked record by phone');
select isnt(private.resolve_salon_client(:'osalon'::uuid, :'ana'::uuid, 'Ana', '061 111 222'),
  :'manual_id'::uuid, 'other salon gets its own record');
select is((select phone from public.salon_clients where id = :'manual_id'::uuid), '+38761111222',
  'phone stored normalized');

-- a different user does not steal a record already linked
select tests.create_user('bo@test.ba', 'Bo', '061 111 222') as bo \gset
select isnt(private.resolve_salon_client(:'salon'::uuid, :'bo'::uuid, 'Bo', '061 111 222'),
  :'manual_id'::uuid, 'linked record is not reassigned to another user');

-- ----------------------------------------------------------------- RLS
select tests.as_user(:'owner'::uuid);
select is((select count(*)::int from public.salon_clients), 2, 'owner sees own salon clients only');
select lives_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'Walk In', '+38761555666')$$, :'salon'),
  'owner can insert');
select throws_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'X', '+38761555667')$$, :'osalon'),
  '42501', null, 'owner cannot insert into another salon');
with u as (update public.salon_clients set full_name = 'Renamed' where id = :'manual_id'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update');

select throws_ok(
  format($$update public.salon_clients set user_id = null where id = %L$$, :'manual_id'),
  '42501', null, 'member cannot update user_id');
select throws_ok(
  format($$update public.salon_clients set salon_id = %L where id = %L$$, :'osalon', :'manual_id'),
  '42501', null, 'member cannot update salon_id');
select throws_ok($$delete from public.salon_clients$$, '42501', null, 'member cannot delete');
select throws_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'Raw', '061 123 456')$$, :'salon'),
  '23514', null, 'raw phone is rejected');
select lives_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'Norm', '+38761123456')$$, :'salon'),
  'normalized phone is accepted');

select tests.as_user(:'amra_user'::uuid);
select is((select count(*)::int from public.salon_clients), 4, 'staff member can select');
select lives_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'Y', '+38761555668')$$, :'salon'),
  'staff member can insert');

select tests.as_user(:'ana'::uuid);
select is((select count(*)::int from public.salon_clients), 0, 'client cannot select');
select throws_ok(
  format($$insert into public.salon_clients (salon_id, full_name, phone) values (%L, 'Z', '+38761555669')$$, :'salon'),
  '42501', null, 'client cannot insert');
with u as (update public.salon_clients set full_name = 'Hacked' returning 1)
select is((select count(*)::int from u), 0, 'client cannot update');

select tests.as_user(:'other'::uuid);
select is((select count(*)::int from public.salon_clients where salon_id = :'salon'::uuid), 0,
  'another salon owner cannot select');
with u as (update public.salon_clients set full_name = 'Hacked' where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another salon owner cannot update');

select tests.as_anon();
select throws_ok($$select count(*) from public.salon_clients$$, '42501', null, 'anon has no access');

-- ------------------------------------------------- private schema access
select tests.as_postgres();
select is(has_function_privilege('authenticated', 'private.resolve_salon_client(uuid,uuid,text,text)', 'execute'), false, 'authenticated cannot execute resolve_salon_client');
select is(has_function_privilege('anon', 'private.resolve_salon_client(uuid,uuid,text,text)', 'execute'), false, 'anon cannot execute resolve_salon_client');
select is(has_schema_privilege('authenticated', 'private', 'usage'), false, 'authenticated has no usage on private');
select is(has_schema_privilege('anon', 'private', 'usage'), false, 'anon has no usage on private');

select * from finish();
rollback;
