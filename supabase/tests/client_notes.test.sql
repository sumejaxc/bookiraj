begin;
select plan(8);

select tests.fixture_salon() as fx \gset
select (:'fx'::jsonb->>'salon')::uuid as salon,
       (:'fx'::jsonb->>'owner')::uuid as owner,
       (:'fx'::jsonb->>'amra_user')::uuid as amra_user,
       (:'fx'::jsonb->>'amra')::uuid as amra,
       (:'fx'::jsonb->>'haircut')::uuid as haircut \gset
select tests.create_user('ben@test.ba', 'Ben', '061 333 444') as ben \gset
select tests.next_monday() as mon \gset
select (:'mon'::date + time '10:00') at time zone 'Europe/Sarajevo' as t1000 \gset

select tests.as_user(:'owner'::uuid);
select public.create_manual_booking(:'salon', :'amra', array[:'haircut']::uuid[], :'t1000', 'Dino', '061 111 222') as b1 \gset
select tests.as_postgres();
select salon_client_id as client from public.bookings where id = :'b1'::uuid \gset
update public.bookings set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour' where id = :'b1'::uuid;

select tests.as_user(:'owner'::uuid);
select lives_ok(format($q$update public.salon_clients set notes = 'Boja 6.1' where id = %L$q$, :'client'), 'the owner writes a note');
select tests.as_user(:'amra_user'::uuid);
select lives_ok(format($q$update public.salon_clients set notes = 'Ipak 7.1' where id = %L$q$, :'client'), 'a hairdresser of the salon writes a note');
select tests.as_postgres();
select is((select notes from public.salon_clients where id = :'client'::uuid), 'Ipak 7.1', 'the note is saved');

select tests.as_user(:'ben'::uuid);
select lives_ok(format($q$update public.salon_clients set notes = 'hacked' where id = %L$q$, :'client'), 'a stranger''s update does nothing');
select is((select count(*)::int from public.salon_clients where id = :'client'::uuid), 0, 'a stranger cannot read the client record');
select tests.as_postgres();
select is((select notes from public.salon_clients where id = :'client'::uuid), 'Ipak 7.1', 'the note is untouched');

-- Statistics: the owner sees income, a hairdresser sees nothing.
select tests.as_user(:'owner'::uuid);
select ok((select coalesce(sum(income), 0) from public.salon_stats(:'salon', now() - interval '1 day', now() + interval '1 day')) > 0, 'the owner sees the income');
select tests.as_user(:'amra_user'::uuid);
select is((select count(*)::int from public.salon_stats(:'salon', now() - interval '1 day', now() + interval '1 day')), 0, 'a hairdresser gets no statistics');
select tests.as_postgres();

select * from finish();
rollback;
