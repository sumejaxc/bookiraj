-- Demo salons and one demo customer for the DEVELOPMENT project. Never run on production.
-- Safe to re-run. The customer has no password, so nobody can sign in as them.
do $$
declare
  r record;
  v_salon uuid;
  v_staff uuid;
  v_name text;
  v_user uuid := '00000000-0000-4000-8000-00000000c001';
begin
  delete from public.salons where description like 'Demo:%';

  for r in select * from (values
    ('Studio Lana', 'Sarajevo', 'Ferhadija 12', 43.8594, 18.4265, 'Demo: šišanje, farbanje i njega kose u centru.', 'Lana', 'Ema'),
    ('Salon Mirna', 'Sarajevo', 'Zmaja od Bosne 8', 43.8563, 18.3968, 'Demo: brzo šišanje i feniranje kod Marijin Dvora.', 'Mirna', 'Sara'),
    ('Frizerski studio Iris', 'Sarajevo', 'Grbavička 24', 43.8507, 18.3899, 'Demo: balayage i pramenovi.', 'Iris', 'Dino'),
    ('Salon Kristal', 'Tuzla', 'Turalibegova 5', 44.5384, 18.6763, 'Demo: svečane frizure i farbanje.', 'Amela', 'Nina'),
    ('Studio Neretva', 'Mostar', 'Kralja Tomislava 3', 43.3438, 17.8078, 'Demo: moderne ženske i muške frizure.', 'Ivana', 'Tarik'),
    ('Salon Vrbas', 'Banja Luka', 'Veselina Masleše 10', 44.7722, 17.1910, 'Demo: njega i obnova kose.', 'Jelena', 'Maja')
  ) as t(name, city, address, lat, lng, description, staff_a, staff_b)
  loop
    insert into public.salons (name, city, address, description, phone, latitude, longitude)
    values (r.name, r.city, r.address, r.description, '+38761000000', r.lat, r.lng)
    returning id into v_salon;

    insert into public.services (salon_id, name, price, work_minutes, wait_minutes, finish_minutes)
    values (v_salon, 'Šišanje', 25, 45, 0, 0),
           (v_salon, 'Feniranje', 15, 30, 0, 0),
           (v_salon, 'Farbanje', 70, 30, 30, 30);

    foreach v_name in array array[r.staff_a, r.staff_b] loop
      insert into public.staff (salon_id, display_name) values (v_salon, v_name) returning id into v_staff;
      insert into public.staff_services select v_staff, id from public.services where salon_id = v_salon;
      insert into public.working_hours (staff_id, weekday, start_time, end_time)
      select v_staff, d, time '09:00', time '17:00' from generate_series(1, 6) d;
    end loop;
  end loop;

  if not exists (select 1 from auth.users where id = v_user) then
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated',
      'demo.customer@example.com', '', now(), '{"provider":"email","providers":["email"]}',
      '{"full_name":"Demo Kupac","phone":"+38761000001","locale":"bs"}', now(), now(), '', '', '', '');
  end if;
end $$;

-- Demo reviews (names and comments are invented).
insert into public.reviews (salon_id, author_name, staff_name, rating, comment, created_at)
select s.id, v.author, (select display_name from public.staff where salon_id = s.id order by display_name limit 1),
       case when (abs(hashtext(s.name)) + v.n) % 4 = 0 then 4 else 5 end, v.comment, now() - make_interval(days => v.n * 9)
from public.salons s
cross join (values
  (1, 'Amina H.', 'Baš sam zadovoljna, frizura je ispala kako sam željela.'),
  (2, 'Dženana M.', 'Ljubazno osoblje i termin je počeo na vrijeme.'),
  (3, 'Selma B.', 'Boja je odlična. Vraćam se sigurno.'),
  (4, 'Marija P.', 'Brzo i uredno, cijena korektna.')
) v(n, author, comment)
where s.description like 'Demo:%' and not exists (select 1 from public.reviews r where r.salon_id = s.id);
