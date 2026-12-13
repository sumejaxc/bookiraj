begin;
select plan(22);

select tests.create_user('Lejla@Test.ba', 'Lejla', '061 300 300') as lejla_user \gset
select tests.create_user('stranger@test.ba', 'Stranger', '061 400 400') as stranger \gset
select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.create_user('unverified@test.ba', 'Unverified') as unverified \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla \gset

update auth.users set email_confirmed_at = null where id = :'unverified'::uuid;

-- another salon with its own owner and staff member
select tests.as_user(:'other'::uuid);
select public.create_salon('Other Salon', 'Mostar', 'Ulica 1', '036 1') as osalon \gset
insert into public.staff (salon_id, display_name) values (:'osalon'::uuid, 'Other staff');
select id as ostaff from public.staff where salon_id = :'osalon'::uuid \gset

-- ------------------------------------------------------- RLS: owner side
select tests.as_user(:'owner'::uuid);
select lives_ok(
  format($$insert into public.staff_invites (salon_id, staff_id, email)
           values (%L, %L, 'lejla@test.ba')$$, :'salon', :'lejla'),
  'owner can invite a hairdresser of their salon');
select is((select count(*)::int from public.staff_invites), 1, 'owner can select their invites');
select throws_ok(
  format($$insert into public.staff_invites (salon_id, staff_id, email)
           values (%L, %L, 'x@test.ba')$$, :'salon', :'ostaff'),
  '42501', null, 'owner cannot invite for a staff member of another salon');
select throws_ok(
  format($$insert into public.staff_invites (salon_id, staff_id, email)
           values (%L, %L, 'x@test.ba')$$, :'osalon', :'ostaff'),
  '42501', null, 'owner cannot invite into a salon they do not own');
with u as (update public.staff_invites set email = 'lejla@test.ba' where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update their invite');

-- non-owners and others
select tests.as_user(:'amra_user'::uuid);
select is((select count(*)::int from public.staff_invites), 0, 'staff member cannot select invites');
select throws_ok(
  format($$insert into public.staff_invites (salon_id, staff_id, email)
           values (%L, %L, 'x@test.ba')$$, :'salon', :'lejla'),
  '42501', null, 'staff member cannot insert an invite');
with u as (update public.staff_invites set email = 'evil@test.ba' returning 1)
select is((select count(*)::int from u), 0, 'staff member cannot update an invite');
with d as (delete from public.staff_invites returning 1)
select is((select count(*)::int from d), 0, 'staff member cannot delete an invite');

select tests.as_user(:'other'::uuid);
select is((select count(*)::int from public.staff_invites), 0, 'another salon owner cannot select the invite');
with u as (update public.staff_invites set email = 'evil@test.ba' returning 1)
select is((select count(*)::int from u), 0, 'another salon owner cannot update the invite');
with d as (delete from public.staff_invites returning 1)
select is((select count(*)::int from d), 0, 'another salon owner cannot delete the invite');

select tests.as_anon();
select throws_ok($$select count(*) from public.staff_invites$$, '42501', null, 'anon cannot read invites');
select throws_ok($$select public.claim_staff_invites()$$, '42501', null, 'anon cannot call claim_staff_invites');

-- ------------------------------------------------------------ claiming
select tests.as_user(:'stranger'::uuid);
select is(public.claim_staff_invites(), 0, 'a user with a different email claims 0');

select tests.as_user(:'unverified'::uuid);
select is(public.claim_staff_invites(), 0, 'a user with an unverified email claims 0');

select tests.as_postgres();
update auth.users set email_confirmed_at = null where id = :'lejla_user'::uuid;
select tests.as_user(:'lejla_user'::uuid);
select is(public.claim_staff_invites(), 0, 'matching email but unverified claims 0');
select tests.as_postgres();
update auth.users set email_confirmed_at = now() where id = :'lejla_user'::uuid;

select tests.as_user(:'lejla_user'::uuid);
select is(public.claim_staff_invites(), 1, 'Lejla@Test.ba claims the lejla@test.ba invite');
select ok(public.is_salon_member(:'salon'::uuid), 'she is now a member of the salon');
select is((select user_id from public.staff where id = :'lejla'::uuid), :'lejla_user'::uuid,
  'her staff row is linked to her user');
select is(public.claim_staff_invites(), 0, 'a second call claims 0');

select tests.as_postgres();
select is(
  (select role from public.salon_members
    where salon_id = :'salon'::uuid and user_id = :'lejla_user'::uuid),
  'staff', 'membership role is staff');

select * from finish();
rollback;
