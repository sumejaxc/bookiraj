-- A worker can charge their own price for a service ("from" prices on the salon page, the price
-- settles once a worker is chosen). No price on the link means the service's own price.

alter table public.staff_services add column price numeric(8,2) check (price is null or price >= 0);

-- What this worker charges for this service (the service's price when they have none; no worker = the service's price).
create function private.service_price(p_service uuid, p_staff uuid)
returns numeric
language sql stable set search_path = ''
as $$
  select coalesce(
           (select ss.price from public.staff_services ss where ss.service_id = p_service and ss.staff_id = p_staff),
           sv.price)
    from public.services sv where sv.id = p_service;
$$;
revoke execute on function private.service_price(uuid, uuid) from public, anon, authenticated;

-- Package deals, now on the worker's prices.
drop function private.booking_total(uuid, uuid[]);
create function private.booking_total(p_salon uuid, p_service_ids uuid[], p_staff uuid default null)
returns numeric
language plpgsql stable set search_path = ''
as $$
declare
  v_left uuid[] := p_service_ids;
  v_total numeric;
  r record;
begin
  select sum(private.service_price(u.id, p_staff)) into v_total from unnest(p_service_ids) as u(id);

  for r in
    select array_agg(ps.service_id) as ids, sum(private.service_price(ps.service_id, p_staff)) - p.price as saving
      from public.packages p
      join public.package_services ps on ps.package_id = p.id
     where p.salon_id = p_salon and p.active
     group by p.id, p.price
    having sum(private.service_price(ps.service_id, p_staff)) > p.price
     order by sum(private.service_price(ps.service_id, p_staff)) - p.price desc, p.id
  loop
    if r.ids <@ v_left then
      v_total := v_total - r.saving;
      v_left := array(select x from unnest(v_left) as x where x <> all (r.ids));
    end if;
  end loop;
  return v_total;
end;
$$;
revoke execute on function private.booking_total(uuid, uuid[], uuid) from public, anon, authenticated;

drop function private.price_booking(uuid, uuid[], timestamptz, text);
drop function private.promo_lines(uuid, uuid[], timestamptz, text);

create function private.promo_lines(p_salon uuid, p_service_ids uuid[], p_start timestamptz, p_source text, p_staff uuid default null)
returns table (service_id uuid, price numeric, promotion_id uuid, promotion_name text)
language sql stable set search_path = ''
as $$
  select sv.id,
         round(private.service_price(sv.id, p_staff) * (1 - coalesce(best.percent, 0) / 100.0), 2),
         best.id, best.name
    from unnest(p_service_ids) as u(id)
    join public.services sv on sv.id = u.id
    left join lateral (
      select p.id, p.name, p.percent
        from public.promotions p
       where p.salon_id = p_salon and p.active
         and p.starts_on <= (p_start at time zone 'Europe/Sarajevo')::date
         and p.ends_on >= (p_start at time zone 'Europe/Sarajevo')::date
         and (p.weekdays is null or (extract(isodow from p_start at time zone 'Europe/Sarajevo'))::int = any (p.weekdays))
         and (p.from_time is null or (p_start at time zone 'Europe/Sarajevo')::time >= p.from_time)
         and (p.to_time is null or (p_start at time zone 'Europe/Sarajevo')::time < p.to_time)
         and (p.kind = 'discount' or p_source = 'app')
         and (not exists (select 1 from public.promotion_services ps where ps.promotion_id = p.id)
              or exists (select 1 from public.promotion_services ps where ps.promotion_id = p.id and ps.service_id = sv.id))
         and (p.max_uses is null
              or (select count(distinct bs.booking_id)
                    from public.booking_services bs
                    join public.bookings b on b.id = bs.booking_id
                   where bs.promotion_id = p.id and b.status = 'confirmed') < p.max_uses)
       order by p.percent desc, p.id
       limit 1
    ) best on true;
$$;

-- The price of a booking: package deals, or promotions, whichever is cheaper.
create function private.price_booking(p_salon uuid, p_service_ids uuid[], p_start timestamptz, p_source text, p_staff uuid default null)
returns table (total numeric, use_promo boolean, promotion_names text)
language plpgsql stable set search_path = ''
as $$
declare
  v_deals numeric := private.booking_total(p_salon, p_service_ids, p_staff);
  v_promo numeric;
  v_any boolean;
  v_names text;
begin
  select sum(l.price), coalesce(bool_or(l.promotion_id is not null), false),
         string_agg(distinct l.promotion_name, ', ')
    into v_promo, v_any, v_names
    from private.promo_lines(p_salon, p_service_ids, p_start, p_source, p_staff) l;
  if v_any and v_promo < v_deals then
    return query select v_promo, true, v_names;
  else
    return query select v_deals, false, null::text;
  end if;
end;
$$;
revoke execute on function private.promo_lines(uuid, uuid[], timestamptz, text, uuid) from public, anon, authenticated;
revoke execute on function private.price_booking(uuid, uuid[], timestamptz, text, uuid) from public, anon, authenticated;

create or replace function private.insert_booking(
  p_salon uuid, p_staff uuid, p_service_ids uuid[], p_start timestamptz,
  p_salon_client uuid, p_client_user uuid, p_source text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_price record;
begin
  perform 1 from public.promotions p
   where p.salon_id = p_salon and p.active and p.max_uses is not null
   order by p.id for update;

  select * into v_price from private.price_booking(p_salon, p_service_ids, p_start, p_source, p_staff);
  begin
    insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source,
                                 starts_at, ends_at, total_price, created_by)
    values (p_salon, p_staff, p_salon_client, p_client_user, p_source,
            p_start, public.booking_client_end(p_service_ids, p_start),
            v_price.total, (select auth.uid()))
    returning id into v_id;

    insert into public.booking_services (booking_id, position, service_id, price, promotion_id)
    select v_id, u.ord, sv.id,
           case when v_price.use_promo then pl.price else private.service_price(sv.id, p_staff) end,
           case when v_price.use_promo then pl.promotion_id end
      from unnest(p_service_ids) with ordinality as u(id, ord)
      join public.services sv on sv.id = u.id
      join private.promo_lines(p_salon, p_service_ids, p_start, p_source, p_staff) pl on pl.service_id = sv.id;

    insert into public.booking_busy (booking_id, staff_id, period)
    select v_id, p_staff, b.period from public.booking_segments(p_service_ids, p_start) b;
  exception when exclusion_violation then
    raise exception using message = 'slot_taken', errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- A package booking keeps the package price; its lines show what the worker charges.
create or replace function public.create_package_booking(
  p_package_id uuid, p_staff_id uuid, p_starts_at timestamptz)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_package public.packages%rowtype;
  v_services uuid[];
  v_booking uuid;
begin
  select * into v_package from public.packages where id = p_package_id and active;
  if not found then
    raise exception using message = 'staff_cannot_do_service', errcode = 'P0001';
  end if;
  select array_agg(ps.service_id order by ps.position) into v_services
    from public.package_services ps where ps.package_id = p_package_id;

  v_booking := public.create_booking(v_package.salon_id, p_staff_id, v_services, p_starts_at);
  update public.bookings set total_price = v_package.price, package_id = v_package.id
   where id = v_booking;
  update public.booking_services bs
     set price = private.service_price(bs.service_id, p_staff_id), promotion_id = null
   where bs.booking_id = v_booking;
  return v_booking;
end;
$$;

-- What the client will pay at this time; with a worker picked, at that worker's prices.
drop function public.quote_booking(uuid, uuid[], timestamptz);
create function public.quote_booking(p_salon_id uuid, p_service_ids uuid[], p_starts_at timestamptz, p_staff_id uuid default null)
returns table (total numeric, list_total numeric, promotion_names text)
language sql stable security definer set search_path = ''
as $$
  select q.total,
         (select sum(private.service_price(u.id, p_staff_id)) from unnest(p_service_ids) as u(id)),
         q.promotion_names
    from private.price_booking(p_salon_id, p_service_ids, p_starts_at, 'app', p_staff_id) q;
$$;
revoke execute on function public.quote_booking(uuid, uuid[], timestamptz, uuid) from public;
grant execute on function public.quote_booking(uuid, uuid[], timestamptz, uuid) to anon, authenticated;

-- Who does a service, and what they charge (null = the service's price). Keeps the prices
-- of workers who stay when no prices are sent.
drop function public.set_service_staff(uuid, uuid[]);
create function public.set_service_staff(p_service_id uuid, p_staff_ids uuid[], p_prices numeric[] default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_salon uuid;
begin
  select salon_id into v_salon from public.services where id = p_service_id;
  if v_salon is null or not public.is_salon_owner(v_salon) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  p_staff_ids := coalesce(p_staff_ids, '{}');
  if p_prices is not null and cardinality(p_prices) <> cardinality(p_staff_ids) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from unnest(p_staff_ids) sid
    where not exists (select 1 from public.staff st where st.id = sid and st.salon_id = v_salon)
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  delete from public.staff_services where service_id = p_service_id and staff_id <> all (p_staff_ids);
  insert into public.staff_services (staff_id, service_id, price)
  select distinct on (u.sid) u.sid, p_service_id, case when p_prices is null then null else p_prices[u.ord] end
    from unnest(p_staff_ids) with ordinality as u(sid, ord)
  on conflict (staff_id, service_id) do update
    set price = case when p_prices is null then public.staff_services.price else excluded.price end;
end;
$$;
revoke execute on function public.set_service_staff(uuid, uuid[], numeric[]) from public, anon;
grant execute on function public.set_service_staff(uuid, uuid[], numeric[]) to authenticated;

-- The worker's page changes which services they do without losing their prices.
create or replace function public.set_staff_services(p_staff_id uuid, p_service_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_salon uuid;
begin
  select salon_id into v_salon from public.staff where id = p_staff_id;
  if v_salon is null or not public.is_salon_owner(v_salon) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  p_service_ids := coalesce(p_service_ids, '{}');
  if exists (
    select 1 from unnest(p_service_ids) sid
    where not exists (select 1 from public.services sv where sv.id = sid and sv.salon_id = v_salon)
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  delete from public.staff_services where staff_id = p_staff_id and service_id <> all (p_service_ids);
  insert into public.staff_services (staff_id, service_id)
  select p_staff_id, sid from (select distinct unnest(p_service_ids) as sid) x
  on conflict do nothing;
end;
$$;
