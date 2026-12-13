begin;
select plan(23);

select tests.create_user('other@test.ba', 'Other Owner') as other \gset
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'lejla')::uuid as lejla,
       (:'fx'::jsonb->>'haircut')::uuid as haircut,
       (:'fx'::jsonb->>'fringe')::uuid as fringe \gset
select tests.as_user(:'other'::uuid);
select public.create_salon('Other', 'Mostar', null, null) as osalon \gset
select tests.as_postgres();
insert into public.staff (salon_id, display_name) values (:'osalon'::uuid, 'Foreign') returning id as ostaff \gset
insert into public.services (salon_id, name, price, work_minutes)
  values (:'osalon'::uuid, 'Foreign cut', 10, 30) returning id as osvc \gset

-- ------------------------------------------------ replace_working_hours
select tests.as_anon();
select throws_ok(format($q$select public.replace_working_hours(%L, '[]')$q$, :'amra'), '42501', null,
  'anon cannot replace hours');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($q$select public.replace_working_hours(%L, '[]')$q$, :'amra'), 'P0001', 'not_allowed',
  'staff cannot replace hours');
select tests.as_user(:'other'::uuid);
select throws_ok(format($q$select public.replace_working_hours(%L, '[]')$q$, :'amra'), 'P0001', 'not_allowed',
  'another salon''s owner cannot replace hours');

select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.replace_working_hours(%L,
  '[{"weekday":1,"start":"08:00","end":"12:00"},{"weekday":2,"start":"14:00","end":"10:00"}]')$q$, :'amra'),
  'P0001', 'invalid_hours', 'a bad row is rejected');
select is((select count(*)::int from public.working_hours where staff_id = :'amra'::uuid), 7,
  'a failing row leaves existing hours untouched');
select throws_ok(format($q$select public.replace_working_hours(%L,
  '[{"weekday":1,"start":"08:00","end":"12:00"},{"weekday":2,"start":"xx","end":"10:00"}]')$q$, :'amra'),
  null, null, 'an unparsable time is rejected');
select is((select count(*)::int from public.working_hours where staff_id = :'amra'::uuid), 7,
  'an unparsable row also leaves existing hours untouched');
select lives_ok(format($q$select public.replace_working_hours(%L,
  '[{"weekday":1,"start":"08:00","end":"12:00"},{"weekday":1,"start":"13:00","end":"17:00"}]')$q$, :'amra'),
  'owner can replace hours');
select is((select count(*)::int from public.working_hours where staff_id = :'amra'::uuid), 2,
  'hours were replaced');
select lives_ok(format($q$select public.replace_working_hours(%L, '[]')$q$, :'amra'),
  'owner can clear hours');
select throws_ok(format($q$select public.replace_working_hours(%L, '[]')$q$, :'ostaff'), 'P0001', 'not_allowed',
  'owner cannot touch another salon''s staff');

-- ------------------------------------------------------ set_service_staff
select tests.as_anon();
select throws_ok(format($q$select public.set_service_staff(%L, '{}')$q$, :'haircut'), '42501', null,
  'anon cannot set service staff');
select tests.as_user(:'amra_user'::uuid);
select throws_ok(format($q$select public.set_service_staff(%L, '{}')$q$, :'haircut'), 'P0001', 'not_allowed',
  'staff cannot set service staff');
select tests.as_user(:'other'::uuid);
select throws_ok(format($q$select public.set_service_staff(%L, '{}')$q$, :'haircut'), 'P0001', 'not_allowed',
  'another owner cannot set service staff');
select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.set_service_staff(%L, array[%L]::uuid[])$q$, :'haircut', :'ostaff'),
  'P0001', 'not_allowed', 'cross-salon staff id is rejected');
select is((select count(*)::int from public.staff_services where service_id = :'haircut'::uuid), 2,
  'rejected call leaves links untouched');
select lives_ok(format($q$select public.set_service_staff(%L, array[%L]::uuid[])$q$, :'haircut', :'lejla'),
  'owner can set service staff');
select is((select array_agg(staff_id) from public.staff_services where service_id = :'haircut'::uuid),
  array[:'lejla'::uuid], 'exactly the chosen staff are linked');

-- ------------------------------------------------------ set_staff_services
select tests.as_anon();
select throws_ok(format($q$select public.set_staff_services(%L, '{}')$q$, :'amra'), '42501', null,
  'anon cannot set staff services');
select tests.as_user(:'other'::uuid);
select throws_ok(format($q$select public.set_staff_services(%L, '{}')$q$, :'amra'), 'P0001', 'not_allowed',
  'another owner cannot set staff services');
select tests.as_user(:'owner'::uuid);
select throws_ok(format($q$select public.set_staff_services(%L, array[%L]::uuid[])$q$, :'amra', :'osvc'),
  'P0001', 'not_allowed', 'cross-salon service id is rejected');
select lives_ok(format($q$select public.set_staff_services(%L, array[%L, %L]::uuid[])$q$,
  :'amra', :'haircut', :'fringe'), 'owner can set staff services');
select is((select count(*)::int from public.staff_services where staff_id = :'amra'::uuid), 2,
  'exactly the chosen services are linked');

select * from finish();
rollback;
