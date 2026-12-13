begin;
select plan(67);

select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.create_user('newbie@test.ba', 'Newbie', '064 555 666') as newbie \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'colouring')::uuid as colouring,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset

-- another salon with its own owner and service
select tests.as_user(:'other'::uuid);
select public.create_salon('Other Salon', 'Mostar', 'Ulica 1', '036 1') as osalon \gset
select is((select count(*)::int from public.salon_private where salon_id = :'osalon'::uuid), 1,
  'create_salon creates the salon_private row');
select lives_ok(format($$insert into public.services (salon_id, name, price, work_minutes)
  values (%L, 'Other service', 10, 30)$$, :'osalon'), 'owner can insert a service');
select id as oservice from public.services where salon_id = :'osalon'::uuid \gset

-- ---------------------------------------------------------------- salons
select tests.as_user(:'owner'::uuid);
with u as (update public.salons set name = 'Renamed' where id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update their salon');
select public.create_salon('Throwaway', 'Tuzla', 'x', 'y') as throwaway \gset
with d as (delete from public.salons where id = :'throwaway'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete their salon');
select tests.as_user(:'other'::uuid);
with u as (update public.salons set name = 'Hacked' where id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update the salon');
with d as (delete from public.salons where id = :'salon'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete the salon');
select tests.as_user(:'amra_user'::uuid);
with u as (update public.salons set name = 'Hacked' where id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff cannot update the salon');
with d as (delete from public.salons where id = :'salon'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot delete the salon');

-- ----------------------------------------------------------- salon_private
select tests.as_anon();
select is((select count(*)::int from public.salon_private), 0, 'anon reads no salon_private rows');
select tests.as_user(:'other'::uuid);
select is((select count(*)::int from public.salon_private where salon_id = :'salon'::uuid), 0,
  'another owner reads 0 salon_private rows of this salon');
with u as (update public.salon_private set notification_email = 'x@x.ba'
           where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update salon_private');
select tests.as_user(:'amra_user'::uuid);
select is((select notification_email from public.salon_private where salon_id = :'salon'::uuid),
  'salon@test.ba', 'staff can read salon_private');
with u as (update public.salon_private set notification_email = 'x@x.ba'
           where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff cannot update salon_private');
select tests.as_user(:'owner'::uuid);
with u as (update public.salon_private set notification_email = 'new@test.ba'
           where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update salon_private');
select tests.as_postgres();
delete from public.salon_private where salon_id = :'salon'::uuid;
select tests.as_user(:'other'::uuid);
select throws_ok(format($$insert into public.salon_private (salon_id) values (%L)$$, :'salon'),
  '42501', null, 'another owner cannot insert salon_private');
select tests.as_user(:'owner'::uuid);
select lives_ok(format($$insert into public.salon_private (salon_id) values (%L)$$, :'salon'),
  'owner can insert salon_private');

-- ----------------------------------------------------------- salon_members
select lives_ok(format($$insert into public.salon_members values (%L, %L, 'staff')$$,
  :'salon', :'newbie'), 'owner can add a member');
with u as (update public.salon_members set role = 'owner'
           where salon_id = :'salon'::uuid and user_id = :'newbie'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update a member');
select tests.as_user(:'other'::uuid);
select throws_ok(format($$insert into public.salon_members values (%L, %L, 'owner')$$,
  :'salon', :'other'), '42501', null, 'another owner cannot add themselves to the salon');
with u as (update public.salon_members set role = 'staff'
           where salon_id = :'salon'::uuid and user_id = :'newbie'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update members');
with d as (delete from public.salon_members where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete members');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($$insert into public.salon_members values (%L, %L, 'owner')$$,
  :'salon', :'other'), '42501', null, 'staff cannot add members');
with u as (update public.salon_members set role = 'owner'
           where salon_id = :'salon'::uuid and user_id = :'amra_user'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff cannot promote themselves');
with d as (delete from public.salon_members where salon_id = :'salon'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot delete members');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.salon_members
           where salon_id = :'salon'::uuid and user_id = :'newbie'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete a member');

-- ------------------------------------------------------------------ staff
select lives_ok(format($$insert into public.staff (salon_id, display_name) values (%L, 'Nina')$$,
  :'salon'), 'owner can insert staff');
select id as nina from public.staff where display_name = 'Nina' \gset
with u as (update public.staff set display_name = 'Nina B' where id = :'nina'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update staff');
select tests.as_user(:'other'::uuid);
with u as (update public.staff set display_name = 'X' where id = :'nina'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update staff');
with d as (delete from public.staff where id = :'nina'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete staff');
select tests.as_user(:'amra_user'::uuid);
with u as (update public.staff set display_name = 'X' where id = :'nina'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff member cannot update staff');
with d as (delete from public.staff where id = :'nina'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff member cannot delete staff');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.staff where id = :'nina'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete staff');

-- --------------------------------------------------------------- services
select lives_ok(format($$insert into public.services (salon_id, name, price, work_minutes)
  values (%L, 'Shave', 8, 15)$$, :'salon'), 'owner can insert a service');
select id as shave from public.services where name = 'Shave' \gset
with u as (update public.services set price = 9 where id = :'shave'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update a service');
select tests.as_user(:'other'::uuid);
select throws_ok(format($$insert into public.services (salon_id, name, price, work_minutes)
  values (%L, 'Evil', 1, 15)$$, :'salon'), '42501', null, 'another owner cannot insert a service');
with d as (delete from public.services where id = :'shave'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete a service');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($$insert into public.services (salon_id, name, price, work_minutes)
  values (%L, 'Evil', 1, 15)$$, :'salon'), '42501', null, 'staff cannot insert a service');
with d as (delete from public.services where id = :'shave'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot delete a service');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.services where id = :'shave'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete a service');

-- --------------------------------------------------------- staff_services
select lives_ok(format($$insert into public.staff_services values (%L, %L)$$, :'lejla', :'colouring'),
  'owner can link staff to a service of their salon');
select throws_ok(format($$insert into public.staff_services values (%L, %L)$$, :'lejla', :'oservice'),
  '42501', null, 'owner cannot link staff to another salon''s service');
select tests.as_user(:'other'::uuid);
select throws_ok(format($$insert into public.staff_services values (%L, %L)$$, :'amra', :'oservice'),
  '42501', null, 'another owner cannot link a foreign staff member');
with d as (delete from public.staff_services where staff_id = :'lejla'::uuid
           and service_id = :'colouring'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot unlink');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($$insert into public.staff_services values (%L, %L)$$, :'amra', :'colouring'),
  '42501', null, 'staff cannot link services');
with d as (delete from public.staff_services where staff_id = :'lejla'::uuid
           and service_id = :'colouring'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot unlink');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.staff_services where staff_id = :'lejla'::uuid
           and service_id = :'colouring'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can unlink');

-- ----------------------------------------------------------- working_hours
select lives_ok(format($$insert into public.working_hours (staff_id, weekday, start_time, end_time)
  values (%L, 7, '10:00', '12:00')$$, :'lejla'), 'owner can add working hours');
select id as wh from public.working_hours where staff_id = :'lejla'::uuid and weekday = 7 \gset
with u as (update public.working_hours set end_time = '13:00' where id = :'wh'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update working hours');
select tests.as_user(:'other'::uuid);
select throws_ok(format($$insert into public.working_hours (staff_id, weekday, start_time, end_time)
  values (%L, 7, '10:00', '12:00')$$, :'lejla'), '42501', null,
  'another owner cannot add working hours');
with u as (update public.working_hours set end_time = '14:00' where id = :'wh'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update working hours');
with d as (delete from public.working_hours where id = :'wh'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete working hours');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($$insert into public.working_hours (staff_id, weekday, start_time, end_time)
  values (%L, 7, '10:00', '12:00')$$, :'amra'), '42501', null,
  'staff cannot add working hours, even their own');
with u as (update public.working_hours set end_time = '14:00' where id = :'wh'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff cannot update working hours');
with d as (delete from public.working_hours where id = :'wh'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff cannot delete working hours');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.working_hours where id = :'wh'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete working hours');

-- --------------------------------------------------------------- time_off
select lives_ok(format($$insert into public.time_off (staff_id, period)
  values (%L, tstzrange(now(), now() + interval '1 day'))$$, :'lejla'),
  'owner can insert time off for any staff member');
select id as lejla_off from public.time_off where staff_id = :'lejla'::uuid \gset
with u as (update public.time_off set note = 'sick' where id = :'lejla_off'::uuid returning 1)
select is((select count(*)::int from u), 1, 'owner can update time off');
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($$insert into public.time_off (staff_id, period)
  values (%L, tstzrange(now(), now() + interval '1 day'))$$, :'amra'),
  'staff member can insert own time off');
select id as amra_off from public.time_off where staff_id = :'amra'::uuid \gset
with u as (update public.time_off set note = 'x' where id = :'amra_off'::uuid returning 1)
select is((select count(*)::int from u), 0, 'staff member cannot update time off (owner only)');
with d as (delete from public.time_off where id = :'lejla_off'::uuid returning 1)
select is((select count(*)::int from d), 0, 'staff member cannot delete a colleague''s time off');
select tests.as_user(:'other'::uuid);
with u as (update public.time_off set note = 'x' where id = :'lejla_off'::uuid returning 1)
select is((select count(*)::int from u), 0, 'another owner cannot update time off');
with d as (delete from public.time_off where id = :'lejla_off'::uuid returning 1)
select is((select count(*)::int from d), 0, 'another owner cannot delete time off');
select tests.as_user(:'amra_user'::uuid);
with d as (delete from public.time_off where id = :'amra_off'::uuid returning 1)
select is((select count(*)::int from d), 1, 'staff member can delete own time off');
select tests.as_user(:'owner'::uuid);
with d as (delete from public.time_off where id = :'lejla_off'::uuid returning 1)
select is((select count(*)::int from d), 1, 'owner can delete time off');

-- --------------------------------------------------------------- profiles
select tests.as_user(:'newbie'::uuid);
with u as (update public.profiles set full_name = 'Newbie Two' where id = :'newbie'::uuid returning 1)
select is((select count(*)::int from u), 1, 'user can update own profile');
with u as (update public.profiles set full_name = 'Hacked' where id = :'owner'::uuid returning 1)
select is((select count(*)::int from u), 0, 'user cannot update another user''s profile');
select throws_ok($$update public.profiles set id = gen_random_uuid() where id = auth.uid()$$,
  '42501', null, 'user cannot change the id of own profile');

select tests.as_postgres();
select * from finish();
rollback;
