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

-- Service groups, featured services and offers for two salons (Iris, Mirna).
do $$
declare
  v_iris uuid := (select id from public.salons where name = 'Frizerski studio Iris');
  v_mirna uuid := (select id from public.salons where name = 'Salon Mirna');
  v_sv uuid; v_p uuid;
begin
  -- extra services (skipped if already added)
  insert into public.services (salon_id, name, price, work_minutes, category, featured)
  select v_iris, x.n, x.p, x.m, x.c, false from (values
    ('Pramenovi', 90, 120, 'Boja'), ('Njega kose', 30, 30, 'Boja'),
    ('Muško šišanje', 15, 30, 'Šišanje'), ('Pranje i feniranje', 20, 30, 'Šišanje'),
    ('Svečana frizura', 45, 60, 'Šišanje')) as x(n, p, m, c)
  where v_iris is not null and not exists (select 1 from public.services s where s.salon_id = v_iris and s.name = x.n);
  insert into public.services (salon_id, name, price, work_minutes, category, featured)
  select v_mirna, x.n, x.p, x.m, x.c, false from (values
    ('Pedikir', 30, 60, 'Nokti'), ('Gel lak', 30, 60, 'Nokti'), ('Nadogradnja noktiju', 55, 120, 'Nokti'),
    ('Pramenovi', 90, 120, 'Kosa'), ('Svečana frizura', 45, 60, 'Kosa')) as x(n, p, m, c)
  where v_mirna is not null and not exists (select 1 from public.services s where s.salon_id = v_mirna and s.name = x.n);

  -- everyone in those salons can do the new services
  insert into public.staff_services (staff_id, service_id)
  select st.id, sv.id from public.staff st join public.services sv on sv.salon_id = st.salon_id
  where st.salon_id in (v_iris, v_mirna)
  on conflict do nothing;

  -- groups and featured on the original ones
  update public.services set category = 'Kosa' where name in ('Šišanje', 'Farbanje', 'Feniranje') and category is null;
  update public.services set category = 'Nokti' where name = 'Manikir';
  update public.services set category = 'Lice i tijelo' where name in ('Tretman lica', 'Masaža leđa', 'Šminkanje', 'Oblikovanje obrva');
  update public.services set category = 'Brijanje' where name = 'Brada i brijanje';
  update public.services set featured = true where name in ('Šišanje', 'Farbanje') and salon_id in (v_iris, v_mirna);
  update public.services set featured = true where name in ('Tretman lica', 'Masaža leđa', 'Šminkanje', 'Brada i brijanje');
  -- Iris keeps the plain "Šišanje" group for its extra haircuts
  update public.services set category = 'Šišanje' where salon_id = v_iris and name = 'Šišanje';
  update public.services set category = 'Boja' where salon_id = v_iris and name = 'Farbanje';

  -- offers
  if v_iris is not null and not exists (select 1 from public.promotions where salon_id = v_iris) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays, from_time, to_time)
    values (v_iris, 'discount', 'Utorak i srijeda ujutro', 20, current_date, current_date + 45, array[2,3], time '09:00', time '12:00');
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, max_uses)
    values (v_iris, 'exclusive', 'Prvih 5 klijenata iz aplikacije', 30, current_date, current_date + 30, 5);
  end if;
  if v_mirna is not null and not exists (select 1 from public.promotions where salon_id = v_mirna) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays)
    values (v_mirna, 'discount', 'Vikend na noktima', 15, current_date, current_date + 60, array[6,7]) returning id into v_p;
    insert into public.promotion_services (promotion_id, service_id)
      select v_p, id from public.services where salon_id = v_mirna and category = 'Nokti';
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, max_uses)
    values (v_mirna, 'exclusive', 'Gel lak za prvih 3', 40, current_date, current_date + 21, 3) returning id into v_p;
    insert into public.promotion_services (promotion_id, service_id)
      select v_p, id from public.services where salon_id = v_mirna and name = 'Gel lak'
      on conflict do nothing;
  end if;
end $$;

-- Offers for the other five demo salons.
do $$
declare
  v_id uuid; v_p uuid;
begin
  -- Salon Kristal: weekday lunch-hour discount on everything, plus a facial deal
  select id into v_id from public.salons where name = 'Salon Kristal';
  if v_id is not null and not exists (select 1 from public.promotions where salon_id = v_id) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays, from_time, to_time)
    values (v_id, 'discount', 'Pauza za ručak −15%', 15, current_date, current_date + 40, array[1,2,3,4,5], time '12:00', time '15:00');
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on)
    values (v_id, 'discount', 'Tretman lica −25%', 25, current_date, current_date + 20) returning id into v_p;
    insert into public.promotion_services (promotion_id, service_id)
      select v_p, id from public.services where salon_id = v_id and name = 'Tretman lica';
  end if;

  -- Salon Vrbas: exclusive massage offer for the first clients from the app
  select id into v_id from public.salons where name = 'Salon Vrbas';
  if v_id is not null and not exists (select 1 from public.promotions where salon_id = v_id) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, max_uses)
    values (v_id, 'exclusive', 'Masaža leđa za prvih 4', 35, current_date, current_date + 25, 4) returning id into v_p;
    insert into public.promotion_services (promotion_id, service_id)
      select v_p, id from public.services where salon_id = v_id and name = 'Masaža leđa';
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays)
    values (v_id, 'discount', 'Srijeda je dan popusta', 10, current_date, current_date + 60, array[3]);
  end if;

  -- Studio Lana: makeup discount on weekends and a big exclusive
  select id into v_id from public.salons where name = 'Studio Lana';
  if v_id is not null and not exists (select 1 from public.promotions where salon_id = v_id) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays)
    values (v_id, 'discount', 'Šminka za vikend −20%', 20, current_date, current_date + 45, array[5,6,7]) returning id into v_p;
    insert into public.promotion_services (promotion_id, service_id)
      select v_p, id from public.services where salon_id = v_id and name = 'Šminkanje';
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, max_uses)
    values (v_id, 'exclusive', 'Dobrodošlica: prvih 10 −40%', 40, current_date, current_date + 30, 10);
  end if;

  -- Studio Neretva: morning barber discount
  select id into v_id from public.salons where name = 'Studio Neretva';
  if v_id is not null and not exists (select 1 from public.promotions where salon_id = v_id) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays, from_time, to_time)
    values (v_id, 'discount', 'Jutarnji popust −20%', 20, current_date, current_date + 50, array[1,2,3,4,5], time '08:00', time '11:00');
  end if;

  -- Salon Neda: a short flash exclusive, starting a few days from now (shows as "upcoming")
  select id into v_id from public.salons where name = 'Salon Neda';
  if v_id is not null and not exists (select 1 from public.promotions where salon_id = v_id) then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, max_uses)
    values (v_id, 'exclusive', 'Prolazi brzo: prvih 3 −50%', 50, current_date + 3, current_date + 10, 3);
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on)
    values (v_id, 'discount', 'Farbanje −15%', 15, current_date, current_date + 30);
  end if;
end $$;

-- Different prices per worker: in each demo salon the first worker (A to Z) charges 10 KM more for a haircut
-- and colouring, the second charges 5 KM less, the rest charge the service price.
update public.staff_services ss
   set price = sv.price + case r.rn when 1 then 10 when 2 then -5 end
  from public.services sv,
       (select ss2.staff_id, ss2.service_id, row_number() over (partition by ss2.service_id order by st.display_name) rn
          from public.staff_services ss2 join public.staff st on st.id = ss2.staff_id) r
 where sv.id = ss.service_id and r.staff_id = ss.staff_id and r.service_id = ss.service_id
   and r.rn <= 2 and ss.price is null
   and sv.name in ('Šišanje', 'Farbanje', 'Brada i brijanje')
   and sv.salon_id in (select id from public.salons where description like 'Demo:%');

-- Price per worker in some demo salons; the others keep one price for everyone (Neretva, Neda).
update public.salons set price_mode = 'worker'
 where name in ('Frizerski studio Iris', 'Salon Kristal', 'Salon Mirna', 'Salon Vrbas', 'Studio Lana');
