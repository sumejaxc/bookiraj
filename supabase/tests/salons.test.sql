begin;
select plan(23);

select tests.create_user('owner2@test.ba', 'Other Owner', '062 111 222') as other_owner \gset
select tests.create_user('client@test.ba', 'Some Client', '063 333 444') as client_uid \gset
select tests.fixture_salon() as fx \gset

-- profiles trigger
select is(
  (select phone from public.profiles where id = :'other_owner'::uuid),
  '062 111 222',
  'signing up creates a profile row with the given phone');
select is(
  (select locale from public.profiles where id = :'other_owner'::uuid),
  'bs',
  'profile locale defaults to bs');

-- create_salon
select tests.as_user(:'other_owner'::uuid);
select lives_ok(
  $$select public.create_salon('Other Salon', 'Mostar', 'Ulica 1', '036 111 222')$$,
  'a signed-in user can create a salon');
select is(
  (select count(*)::int from public.salon_members
    where user_id = :'other_owner'::uuid and role = 'owner'),
  1,
  'the creator is an owner in salon_members');
select tests.as_anon();
select throws_ok(
  $$select public.create_salon('Nope', 'Tuzla', 'x', 'y')$$,
  '42501', null,
  'anon cannot create a salon (no execute grant)');

-- public reads
select is(
  (select count(*)::int from public.services where salon_id = (:'fx'::jsonb->>'salon')::uuid),
  4, 'anon sees the 4 services of the salon');
select tests.as_postgres();
update public.services set active = false where id = (:'fx'::jsonb->>'fringe')::uuid;
update public.staff set active = false where id = (:'fx'::jsonb->>'lejla')::uuid;
select tests.as_anon();
select is(
  (select count(*)::int from public.services where salon_id = (:'fx'::jsonb->>'salon')::uuid),
  4, 'anon still sees inactive services (app filters active)');
select is(
  (select count(*)::int from public.staff where salon_id = (:'fx'::jsonb->>'salon')::uuid),
  2, 'anon still sees inactive staff');
select cmp_ok(
  (select count(*)::int from public.salons), '>=', 2, 'anon sees salons');
select cmp_ok(
  (select count(*)::int from public.working_hours), '>', 0, 'anon sees working hours');
select cmp_ok(
  (select count(*)::int from public.staff_services), '>', 0, 'anon sees staff_services');
select is(
  (select count(*)::int from public.profiles), 0, 'anon sees no profiles');

-- another salon's owner
select tests.as_user(:'other_owner'::uuid);
with u as (
  update public.services set price = 1
   where salon_id = (:'fx'::jsonb->>'salon')::uuid returning 1)
select is((select count(*)::int from u), 0, 'another salon''s owner updates 0 services');
select throws_ok(
  format($$insert into public.staff (salon_id, display_name) values (%L, 'Intruder')$$,
         :'fx'::jsonb->>'salon'),
  '42501', null, 'another salon''s owner cannot insert staff');
select is(
  (select count(*)::int from public.salon_members
    where salon_id = (:'fx'::jsonb->>'salon')::uuid),
  0, 'another salon''s owner sees 0 membership rows');
select is(
  (select count(*)::int from public.time_off), 0, 'another salon''s owner sees no time off');

-- Amra (staff, not owner)
select tests.as_user((:'fx'::jsonb->>'amra_user')::uuid);
with u as (
  update public.services set price = 1
   where salon_id = (:'fx'::jsonb->>'salon')::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff member cannot update services');
select lives_ok(
  format($$insert into public.time_off (staff_id, period) values (%L, tstzrange(now(), now() + interval '1 day'))$$,
         :'fx'::jsonb->>'amra'),
  'staff member can insert time off for herself');
select throws_ok(
  format($$insert into public.time_off (staff_id, period) values (%L, tstzrange(now(), now() + interval '1 day'))$$,
         :'fx'::jsonb->>'lejla'),
  '42501', null, 'staff member cannot insert time off for a colleague');
select is(
  (select count(*)::int from public.salon_members), 2,
  'staff member sees all membership rows of her salon (and no others)');

-- time_off visibility
select tests.as_user(:'client_uid'::uuid);
select is((select count(*)::int from public.time_off), 0, 'a client sees no time off');
select is((select count(*)::int from public.salon_members), 0, 'a client sees no memberships');
select is((select count(*)::int from public.profiles), 1, 'a user reads only their own profile');

select tests.as_postgres();
select * from finish();
rollback;
