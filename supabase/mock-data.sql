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

-- Demo categories, with a service for each extra one.
do $$
declare r record; v_salon uuid; v_service uuid;
begin
  for r in select * from (values
    ('Studio Lana', '{hair,makeup}'::text[], 'Šminkanje', 45, 40),
    ('Salon Mirna', '{hair,nails}', 'Manikir', 45, 25),
    ('Frizerski studio Iris', '{hair,brows}', 'Oblikovanje obrva', 20, 10),
    ('Salon Kristal', '{hair,makeup,face}', 'Tretman lica', 60, 50),
    ('Studio Neretva', '{barber,hair}', 'Brada i brijanje', 30, 15),
    ('Salon Vrbas', '{massage,depilation,face}', 'Masaža leđa', 45, 40)
  ) t(name, cats, service, minutes, price)
  loop
    select id into v_salon from public.salons where name = r.name and description like 'Demo:%';
    continue when v_salon is null;
    update public.salons set categories = r.cats where id = v_salon;
    if not exists (select 1 from public.services where salon_id = v_salon and name = r.service) then
      insert into public.services (salon_id, name, price, work_minutes)
      values (v_salon, r.service, r.price, r.minutes) returning id into v_service;
      insert into public.staff_services select id, v_service from public.staff where salon_id = v_salon;
    end if;
  end loop;
end $$;

-- Demo packages: each demo salon's first two services, 15% cheaper together.
do $$
declare r record; v_package uuid;
begin
  for r in
    select s.id as salon_id, array_agg(x.id order by x.name) as ids, round(sum(x.price) * 0.85) as price
      from public.salons s
      cross join lateral (select id, name, price from public.services where salon_id = s.id and active order by name limit 2) x
     where s.description like 'Demo:%' and not exists (select 1 from public.packages p where p.salon_id = s.id)
     group by s.id
    having count(*) = 2
  loop
    insert into public.packages (salon_id, name, description, price)
    values (r.salon_id, 'Paket za uštedu', 'Dvije usluge u jednom terminu, povoljnije.', r.price)
    returning id into v_package;
    insert into public.package_services (package_id, position, service_id)
    select v_package, u.ord, u.id from unnest(r.ids) with ordinality as u(id, ord);
  end loop;
end $$;

-- Demo hairdresser ratings, for the demo salons' reviews only.
update public.reviews r set staff_id = st.id, staff_rating = r.rating
  from public.staff st, public.salons s
 where s.id = r.salon_id and s.description like 'Demo:%'
   and st.salon_id = r.salon_id and st.display_name = r.staff_name and r.staff_rating is null;

-- Demo work photos (upload work-1..4.png to salon-photos/demo/) and hairdresser comments.
insert into public.staff_photos (staff_id, path)
select st.id, 'demo/work-' || n || '.png'
  from public.staff st join public.salons s on s.id = st.salon_id
 cross join generate_series(1, 4) n
 where s.description like 'Demo:%' and not exists (select 1 from public.staff_photos p where p.staff_id = st.id);

update public.reviews r set staff_comment =
    case when r.staff_rating = 5 then 'Zna tačno šta radi, izlazim presretna.' else 'Dobar posao i ugodan razgovor.' end
  from public.salons s
 where s.id = r.salon_id and s.description like 'Demo:%' and r.staff_rating is not null and r.staff_comment is null;
