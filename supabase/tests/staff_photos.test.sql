begin;
select plan(4);
select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra')::uuid as amra \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset

select tests.as_user(:'ben'::uuid);
select throws_ok(format($q$insert into public.staff_photos (staff_id, path) values (%L, 'x')$q$, :'amra'),
  '42501', null, 'a client cannot add work photos');
select tests.as_postgres();
select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$insert into public.staff_photos (staff_id, path) values (%L, 'a.jpg')$q$, :'amra'), 'the owner adds one');
select tests.as_postgres();
select tests.as_anon();
select is((select count(*)::int from public.staff_photos where staff_id = :'amra'::uuid), 1, 'anyone can see it');
select throws_ok(format($q$delete from public.staff_photos where staff_id = %L$q$, :'amra'), '42501', null, 'anon cannot remove it');
select tests.as_postgres();
select * from finish();
rollback;
