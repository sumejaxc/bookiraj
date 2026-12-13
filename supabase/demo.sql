-- Demo salon for the LOCAL database only. Never run against the online project.
-- Load:   docker exec -i supabase_db_bookiraj psql -U postgres -d postgres < supabase/demo.sql
-- Wiped by `npx supabase db reset`; load it again afterwards.
-- Safe to re-run: it removes the previous demo data first.
--
-- Logins (password for all: demo1234):
--   vlasnik@demo.ba  owner of "Salon Demo"
--   amra@demo.ba     hairdresser (staff)
--   ana@demo.ba      client

begin;

-- Remove earlier demo data
delete from public.salons where name = 'Salon Demo';
delete from auth.users where email in ('vlasnik@demo.ba', 'amra@demo.ba', 'ana@demo.ba');

create function pg_temp.demo_user(p_email text, p_name text, p_phone text) returns uuid
language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
    crypt('demo1234', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('full_name', p_name, 'phone', p_phone, 'locale', 'bs'),
    now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text,
    jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now());
  return v_id;
end $$;

-- One booking: salon client + booking + services + busy stretches
create function pg_temp.demo_book(p_salon uuid, p_staff uuid, p_client uuid, p_user uuid,
  p_source text, p_services uuid[], p_start timestamptz, p_by uuid) returns uuid
language plpgsql as $$
declare v_id uuid;
begin
  insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source,
    starts_at, ends_at, total_price, created_by)
  values (p_salon, p_staff, p_client, p_user, p_source, p_start,
    public.booking_client_end(p_services, p_start),
    (select sum(price) from public.services where id = any(p_services)), p_by)
  returning id into v_id;
  insert into public.booking_services (booking_id, position, service_id, price)
  select v_id, s.ord, s.id, sv.price
  from unnest(p_services) with ordinality s(id, ord) join public.services sv on sv.id = s.id;
  insert into public.booking_busy (booking_id, staff_id, period)
  select v_id, p_staff, period from public.booking_segments(p_services, p_start);
  return v_id;
end $$;

do $$
declare
  owner uuid := pg_temp.demo_user('vlasnik@demo.ba', 'Mirela Vlasnik', '+38761100100');
  amra_u uuid := pg_temp.demo_user('amra@demo.ba', 'Amra Hodžić', '+38761200200');
  ana_u uuid := pg_temp.demo_user('ana@demo.ba', 'Ana Kovač', '+38761300300');
  salon uuid; amra uuid; lejla uuid; dino uuid;
  sisanje uuid; farbanje uuid; fen uuid; siske uuid; musko uuid;
  c_ana uuid; c_selma uuid; c_edin uuid;
  mon date := current_date + (8 - extract(isodow from current_date)::int); -- next Monday
  cancelled uuid;
  d int;
begin
  insert into public.salons (name, address, city, description, phone)
  values ('Salon Demo', 'Ferhadija 12', 'Sarajevo',
          'Demo salon za lokalno testiranje bookiraj aplikacije.', '+38733123456')
  returning id into salon;
  insert into public.salon_private (salon_id, notification_email) values (salon, 'vlasnik@demo.ba');
  insert into public.salon_members (salon_id, user_id, role)
  values (salon, owner, 'owner'), (salon, amra_u, 'staff');

  insert into public.staff (salon_id, user_id, display_name) values (salon, amra_u, 'Amra') returning id into amra;
  insert into public.staff (salon_id, display_name) values (salon, 'Lejla') returning id into lejla;
  insert into public.staff (salon_id, display_name) values (salon, 'Dino') returning id into dino;

  insert into public.services (salon_id, name, price, work_minutes) values (salon, 'Šišanje', 20, 45) returning id into sisanje;
  insert into public.services (salon_id, name, price, work_minutes, wait_minutes, finish_minutes)
    values (salon, 'Farbanje', 80, 30, 30, 20) returning id into farbanje;
  insert into public.services (salon_id, name, price, work_minutes, cleanup_minutes) values (salon, 'Feniranje', 15, 30, 10) returning id into fen;
  insert into public.services (salon_id, name, price, work_minutes) values (salon, 'Šišanje šiški', 5, 20) returning id into siske;
  insert into public.services (salon_id, name, price, work_minutes) values (salon, 'Muško šišanje', 12, 30) returning id into musko;

  insert into public.staff_services (staff_id, service_id) values
    (amra, sisanje), (amra, farbanje), (amra, fen), (amra, siske),
    (lejla, sisanje), (lejla, fen),
    (dino, sisanje), (dino, musko);

  for d in 1..6 loop
    insert into public.working_hours (staff_id, weekday, start_time, end_time) values
      (amra, d, '09:00', '17:00'),
      (lejla, d, '09:00', '12:00'), (lejla, d, '13:00', '17:00');
    if d <= 5 then
      insert into public.working_hours (staff_id, weekday, start_time, end_time) values (dino, d, '10:00', '18:00');
    end if;
  end loop;

  -- Dino is off on Wednesday next week
  insert into public.time_off (staff_id, period, note)
  values (dino, tstzrange(((mon + 2) + time '00:00') at time zone 'Europe/Sarajevo',
                          ((mon + 3) + time '00:00') at time zone 'Europe/Sarajevo'), 'Godišnji odmor');

  insert into public.salon_clients (salon_id, user_id, full_name, phone) values (salon, ana_u, 'Ana Kovač', '+38761300300') returning id into c_ana;
  insert into public.salon_clients (salon_id, full_name, phone) values (salon, 'Selma Begić', '+38762400400') returning id into c_selma;
  insert into public.salon_clients (salon_id, full_name, phone) values (salon, 'Edin Mujić', '+38765500500') returning id into c_edin;

  -- Monday: Ana's colouring with Amra (app); Edin's fringe trim fits in the colour wait (manual)
  perform pg_temp.demo_book(salon, amra, c_ana, ana_u, 'app', array[farbanje], ((mon + time '09:00') at time zone 'Europe/Sarajevo'), ana_u);
  perform pg_temp.demo_book(salon, amra, c_edin, null, 'manual', array[siske], ((mon + time '09:30') at time zone 'Europe/Sarajevo'), amra_u);
  -- Monday: Selma, haircut + blow-dry with Lejla (manual)
  perform pg_temp.demo_book(salon, lejla, c_selma, null, 'manual', array[sisanje, fen], ((mon + time '10:00') at time zone 'Europe/Sarajevo'), owner);
  -- Tuesday: Edin, men's haircut with Dino (manual)
  perform pg_temp.demo_book(salon, dino, c_edin, null, 'manual', array[musko], (((mon + 1) + time '11:00') at time zone 'Europe/Sarajevo'), owner);
  -- Tuesday: Ana's haircut with Lejla, cancelled by Ana
  cancelled := pg_temp.demo_book(salon, lejla, c_ana, ana_u, 'app', array[sisanje], (((mon + 1) + time '14:00') at time zone 'Europe/Sarajevo'), ana_u);
  update public.bookings set status = 'cancelled', cancelled_at = now(), cancelled_by = ana_u where id = cancelled;
  delete from public.booking_busy where booking_id = cancelled;
end $$;

commit;
