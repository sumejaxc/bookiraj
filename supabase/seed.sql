-- Local-only test helpers and fixture. Never a migration.

create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.create_user(
  p_email text, p_name text default 'Test', p_phone text default '061 000 000')
returns uuid
language plpgsql
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change)
  values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    p_email, '', now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', p_name, 'phone', p_phone),
    now(), now(), '', '', '', '');
  return v_id;
end;
$$;

create or replace function tests.as_user(p_uid uuid) returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  perform set_config('role', 'authenticated', true);
end;
$$;

create or replace function tests.as_anon() returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('role', 'anon', true);
end;
$$;

create or replace function tests.as_postgres() returns void
language plpgsql
as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
end;
$$;

create or replace function tests.fixture_salon() returns jsonb
language plpgsql
as $$
declare
  v_salon uuid; v_owner uuid; v_amra_user uuid; v_amra uuid; v_lejla uuid;
  v_haircut uuid; v_colouring uuid; v_blowdry uuid; v_fringe uuid;
  d int;
begin
  v_owner := tests.create_user('owner@test.ba', 'Salon Owner', '061 100 100');
  v_amra_user := tests.create_user('amra@test.ba', 'Amra', '061 200 200');

  insert into public.salons (name, city) values ('Salon Test', 'Sarajevo')
  returning id into v_salon;
  insert into public.salon_private (salon_id, notification_email)
    values (v_salon, 'salon@test.ba');
  insert into public.salon_members (salon_id, user_id, role) values
    (v_salon, v_owner, 'owner'), (v_salon, v_amra_user, 'staff');

  insert into public.services (salon_id, name, price, work_minutes)
    values (v_salon, 'Haircut', 20.00, 45) returning id into v_haircut;
  insert into public.services (salon_id, name, price, work_minutes, wait_minutes, finish_minutes)
    values (v_salon, 'Colouring', 80.00, 30, 30, 20) returning id into v_colouring;
  insert into public.services (salon_id, name, price, work_minutes, cleanup_minutes)
    values (v_salon, 'Blowdry', 15.00, 30, 10) returning id into v_blowdry;
  insert into public.services (salon_id, name, price, work_minutes)
    values (v_salon, 'Fringe', 5.00, 20) returning id into v_fringe;

  insert into public.staff (salon_id, user_id, display_name)
    values (v_salon, v_amra_user, 'Amra') returning id into v_amra;
  insert into public.staff (salon_id, display_name)
    values (v_salon, 'Lejla') returning id into v_lejla;

  insert into public.staff_services (staff_id, service_id)
    values (v_amra, v_haircut), (v_amra, v_colouring), (v_amra, v_blowdry), (v_amra, v_fringe),
           (v_lejla, v_haircut), (v_lejla, v_blowdry);

  for d in 1..6 loop
    insert into public.working_hours (staff_id, weekday, start_time, end_time)
      values (v_amra, d, '09:00', '17:00'),
             (v_lejla, d, '09:00', '12:00'),
             (v_lejla, d, '13:00', '17:00');
  end loop;
  insert into public.working_hours (staff_id, weekday, start_time, end_time)
    values (v_amra, 7, '10:00', '14:00');

  return jsonb_build_object(
    'salon', v_salon, 'owner', v_owner, 'amra_user', v_amra_user,
    'amra', v_amra, 'lejla', v_lejla,
    'haircut', v_haircut, 'colouring', v_colouring,
    'blowdry', v_blowdry, 'fringe', v_fringe);
end;
$$;

-- The Monday 7–13 days from current_date (always inside the 30-day horizon).
create or replace function tests.next_monday() returns date
language sql
stable
as $$
  select current_date + 7 + ((8 - extract(isodow from current_date)::int) % 7);
$$;
