-- Demo appointments for the DEVELOPMENT project. Never run on production.
-- Fills every salon that is not itself a demo salon (give it hairdressers and
-- services first if it has none), and books its owner at some demo salons.
-- Safe to re-run. To remove the appointments:
--   delete from public.bookings where created_by is null;
do $$
declare
  salon record;
  plan record;
  v_staff uuid[];
  v_services uuid[];
  v_member uuid;
  v_owner uuid;
  v_name text;
  v_phone text;
  v_day date := (now() at time zone 'Europe/Sarajevo')::date;
  v_at timestamptz;
  v_id uuid;
begin
  for salon in
    select s.id, m.user_id as owner from public.salons s
      join public.salon_members m on m.salon_id = s.id and m.role = 'owner'
     where s.description is null or s.description not like 'Demo:%'
  loop
    if not exists (select 1 from public.services where salon_id = salon.id and active) then
      insert into public.services (salon_id, name, price, work_minutes, wait_minutes, finish_minutes)
      values (salon.id, 'Šišanje', 25, 45, 0, 0), (salon.id, 'Feniranje', 15, 30, 0, 0), (salon.id, 'Farbanje', 70, 30, 30, 30);
    end if;
    if not exists (select 1 from public.staff where salon_id = salon.id and active) then
      foreach v_name in array array['Amra', 'Lejla'] loop
        insert into public.staff (salon_id, display_name) values (salon.id, v_name) returning id into v_member;
        insert into public.staff_services select v_member, id from public.services where salon_id = salon.id;
        insert into public.working_hours (staff_id, weekday, start_time, end_time)
        select v_member, d, time '09:00', time '17:00' from generate_series(1, 6) d;
      end loop;
    end if;
    select array_agg(id order by display_name) into v_staff from public.staff where salon_id = salon.id and active;
    select array_agg(id order by name) into v_services from public.services where salon_id = salon.id and active;

    for plan in select * from (values
      (0, '09:00', 1, 1, 'Amina H.', '061000101'), (0, '10:30', 1, 2, 'Selma B.', '061000102'),
      (0, '09:30', 2, 3, 'Marija P.', '061000103'), (0, '12:00', 2, 1, 'Dino K.', '061000104'),
      (0, '13:00', 1, 3, 'Lana S.', '061000105'), (0, '15:00', 2, 2, 'Ena M.', '061000106'),
      (1, '09:00', 2, 1, 'Tarik O.', '061000107'), (1, '11:00', 1, 2, 'Nina R.', '061000108'),
      (1, '14:00', 1, 1, 'Amina H.', '061000101'), (2, '10:00', 1, 3, 'Sara V.', '061000109'),
      (2, '12:30', 2, 1, 'Selma B.', '061000102'), (3, '09:00', 1, 1, 'Marija P.', '061000103'),
      (4, '16:00', 2, 2, 'Dino K.', '061000104'),
      -- earlier visits, so some clients are returning ones
      (-20, '09:00', 1, 1, 'Amina H.', '061000101'), (-48, '11:00', 1, 3, 'Amina H.', '061000101'),
      (-9, '10:00', 2, 2, 'Selma B.', '061000102'), (-30, '10:00', 1, 1, 'Selma B.', '061000102'),
      (-55, '10:00', 1, 3, 'Selma B.', '061000102'), (-80, '10:00', 2, 1, 'Selma B.', '061000102'),
      (-14, '12:00', 2, 1, 'Dino K.', '061000104')
    ) as t(days, at, staff, service, client, phone)
    loop
      v_at := ((v_day + plan.days) + plan.at::time) at time zone 'Europe/Sarajevo';
      begin
        perform private.insert_booking(
          salon.id, v_staff[1 + (plan.staff - 1) % cardinality(v_staff)],
          array[v_services[1 + (plan.service - 1) % cardinality(v_services)]], v_at,
          private.resolve_salon_client(salon.id, null, plan.client, plan.phone), null, 'manual');
      exception when others then
        null; -- that time is already taken
      end;
    end loop;

    -- The owner as a client: two coming up and one visit to rate.
    v_owner := salon.owner;
    select coalesce(nullif(full_name, ''), 'Klijent'), coalesce(public.normalize_phone(phone), public.normalize_phone('061000100'))
      into v_name, v_phone from public.profiles where id = v_owner;
    for plan in select * from (values
      ('Studio Lana', 1, '11:00', 'Kraće sa strane, molim.'),
      ('Salon Mirna', 5, '14:00', null),
      ('Frizerski studio Iris', -6, '10:00', null)
    ) as t(salon_name, days, at, note)
    loop
      v_at := ((v_day + plan.days) + plan.at::time) at time zone 'Europe/Sarajevo';
      begin
        select private.insert_booking(
          s.id, (select id from public.staff where salon_id = s.id order by display_name limit 1),
          array[(select id from public.services where salon_id = s.id order by name desc limit 1)], v_at,
          private.resolve_salon_client(s.id, v_owner, v_name, v_phone), v_owner, 'app')
          into v_id
          from public.salons s
         where s.name = plan.salon_name and s.description like 'Demo:%'
           and not exists (select 1 from public.bookings b where b.salon_id = s.id and b.client_user_id = v_owner and b.created_by is null);
        if v_id is not null and plan.note is not null then
          update public.bookings set note = plan.note where id = v_id;
        end if;
      exception when others then
        null;
      end;
    end loop;
  end loop;
end $$;

select s.name as salon, count(*) as appointments, count(*) filter (where b.client_user_id is not null) as booked_by_owner
  from public.bookings b join public.salons s on s.id = b.salon_id
 where b.created_by is null group by s.name order by s.name;
