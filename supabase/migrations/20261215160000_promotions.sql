-- Promotions: a percentage off services on set days and hours ("discount"), or the same limited to
-- the first N bookings and only for clients booking in the app ("exclusive"). They never add up with
-- package deals: the client gets whichever is cheaper. Prices are always worked out here, never by the app.

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  kind text not null check (kind in ('discount', 'exclusive')),
  name text not null check (char_length(trim(name)) between 1 and 60),
  percent int not null check (percent between 5 and 90),
  starts_on date not null,
  ends_on date not null,
  -- ISO weekdays (1 = Monday … 7 = Sunday); null means every day.
  weekdays int[] check (weekdays is null or (cardinality(weekdays) > 0 and weekdays <@ array[1,2,3,4,5,6,7])),
  -- Booking start time window, local time; null means all day.
  from_time time,
  to_time time,
  -- Only for exclusive offers: how many bookings can use it.
  max_uses int check (max_uses is null or max_uses > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check ((from_time is null) = (to_time is null)),
  check (from_time is null or from_time < to_time)
);
create index promotions_salon_idx on public.promotions (salon_id, ends_on);

-- No rows here means the promotion covers every service of the salon.
create table public.promotion_services (
  promotion_id uuid not null references public.promotions on delete cascade,
  service_id uuid not null references public.services on delete cascade,
  primary key (promotion_id, service_id)
);

alter table public.booking_services add column promotion_id uuid references public.promotions on delete set null;
create index booking_services_promotion_idx on public.booking_services (promotion_id) where promotion_id is not null;

alter table public.promotions enable row level security;
alter table public.promotion_services enable row level security;
revoke all on public.promotions, public.promotion_services from anon, authenticated;
grant select on public.promotions, public.promotion_services to anon, authenticated;
create policy promotions_select on public.promotions for select to anon, authenticated using (true);
create policy promotion_services_select on public.promotion_services for select to anon, authenticated using (true);

-- What each service costs at this time, with the best promotion that applies to it.
create function private.promo_lines(p_salon uuid, p_service_ids uuid[], p_start timestamptz, p_source text)
returns table (service_id uuid, price numeric, promotion_id uuid, promotion_name text)
language sql stable set search_path = ''
as $$
  select sv.id,
         round(sv.price * (1 - coalesce(best.percent, 0) / 100.0), 2),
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
create function private.price_booking(p_salon uuid, p_service_ids uuid[], p_start timestamptz, p_source text)
returns table (total numeric, use_promo boolean, promotion_names text)
language plpgsql stable set search_path = ''
as $$
declare
  v_deals numeric := private.booking_total(p_salon, p_service_ids);
  v_promo numeric;
  v_any boolean;
  v_names text;
begin
  select sum(l.price), coalesce(bool_or(l.promotion_id is not null), false),
         string_agg(distinct l.promotion_name, ', ')
    into v_promo, v_any, v_names
    from private.promo_lines(p_salon, p_service_ids, p_start, p_source) l;
  if v_any and v_promo < v_deals then
    return query select v_promo, true, v_names;
  else
    return query select v_deals, false, null::text;
  end if;
end;
$$;

revoke execute on function private.promo_lines(uuid, uuid[], timestamptz, text) from public, anon, authenticated;
revoke execute on function private.price_booking(uuid, uuid[], timestamptz, text) from public, anon, authenticated;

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
  -- Limited offers are counted one booking at a time, so the last place cannot be given twice.
  perform 1 from public.promotions p
   where p.salon_id = p_salon and p.active and p.max_uses is not null
   order by p.id for update;

  select * into v_price from private.price_booking(p_salon, p_service_ids, p_start, p_source);
  begin
    insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source,
                                 starts_at, ends_at, total_price, created_by)
    values (p_salon, p_staff, p_salon_client, p_client_user, p_source,
            p_start, public.booking_client_end(p_service_ids, p_start),
            v_price.total, (select auth.uid()))
    returning id into v_id;

    insert into public.booking_services (booking_id, position, service_id, price, promotion_id)
    select v_id, u.ord, sv.id,
           case when v_price.use_promo then pl.price else sv.price end,
           case when v_price.use_promo then pl.promotion_id end
      from unnest(p_service_ids) with ordinality as u(id, ord)
      join public.services sv on sv.id = u.id
      join private.promo_lines(p_salon, p_service_ids, p_start, p_source) pl on pl.service_id = sv.id;

    insert into public.booking_busy (booking_id, staff_id, period)
    select v_id, p_staff, b.period from public.booking_segments(p_service_ids, p_start) b;
  exception when exclusion_violation then
    raise exception using message = 'slot_taken', errcode = 'P0001';
  end;

  return v_id;
end;
$$;

-- A package booking keeps the package price and takes no promotion.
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
     set price = (select sv.price from public.services sv where sv.id = bs.service_id), promotion_id = null
   where bs.booking_id = v_booking;
  return v_booking;
end;
$$;

-- What the client will pay for these services at this time (also before signing in).
create function public.quote_booking(p_salon_id uuid, p_service_ids uuid[], p_starts_at timestamptz)
returns table (total numeric, list_total numeric, promotion_names text)
language sql stable security definer set search_path = ''
as $$
  select q.total,
         (select sum(sv.price) from unnest(p_service_ids) as u(id) join public.services sv on sv.id = u.id),
         q.promotion_names
    from private.price_booking(p_salon_id, p_service_ids, p_starts_at, 'app') q;
$$;

-- Promotions still running or coming, with places left on limited ones.
create function public.salon_promotions(p_salon_id uuid)
returns table (
  id uuid, kind text, name text, percent int, starts_on date, ends_on date, weekdays int[],
  from_time time, to_time time, max_uses int, spots_left int, service_ids uuid[]
)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.kind, p.name, p.percent, p.starts_on, p.ends_on, p.weekdays, p.from_time, p.to_time, p.max_uses,
         case when p.max_uses is null then null else greatest(0, p.max_uses - (
           select count(distinct bs.booking_id)::int from public.booking_services bs
             join public.bookings b on b.id = bs.booking_id
            where bs.promotion_id = p.id and b.status = 'confirmed'))::int end,
         coalesce((select array_agg(ps.service_id) from public.promotion_services ps where ps.promotion_id = p.id), '{}')
    from public.promotions p
   where p.salon_id = p_salon_id and p.active
     and p.ends_on >= (now() at time zone 'Europe/Sarajevo')::date
   order by p.starts_on, p.name;
$$;

-- Owners create and change promotions here.
create function public.save_promotion(
  p_salon_id uuid, p_kind text, p_name text, p_percent int, p_starts_on date, p_ends_on date,
  p_weekdays int[], p_from_time time, p_to_time time, p_max_uses int, p_service_ids uuid[],
  p_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if not public.is_salon_owner(p_salon_id) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_service_ids), 0) > 0
     and (select count(*) from public.services sv
           where sv.id = any(p_service_ids) and sv.salon_id = p_salon_id and sv.active)
         <> cardinality(p_service_ids) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.promotions (salon_id, kind, name, percent, starts_on, ends_on, weekdays, from_time, to_time, max_uses)
    values (p_salon_id, p_kind, trim(p_name), p_percent, p_starts_on, p_ends_on,
            nullif(p_weekdays, '{}'), p_from_time, p_to_time, case when p_kind = 'exclusive' then p_max_uses end)
    returning id into v_id;
  else
    update public.promotions
       set kind = p_kind, name = trim(p_name), percent = p_percent, starts_on = p_starts_on, ends_on = p_ends_on,
           weekdays = nullif(p_weekdays, '{}'), from_time = p_from_time, to_time = p_to_time,
           max_uses = case when p_kind = 'exclusive' then p_max_uses end
     where id = v_id and salon_id = p_salon_id;
    if not found then
      raise exception using message = 'not_allowed', errcode = 'P0001';
    end if;
    delete from public.promotion_services where promotion_id = v_id;
  end if;
  insert into public.promotion_services (promotion_id, service_id)
  select v_id, x from unnest(coalesce(p_service_ids, '{}')) as x;
  return v_id;
end;
$$;

create function public.remove_promotion(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.promotions set active = false
   where id = p_id and public.is_salon_owner(salon_id);
  if not found then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.quote_booking(uuid, uuid[], timestamptz) from public;
revoke execute on function public.salon_promotions(uuid) from public;
revoke execute on function public.save_promotion(uuid, text, text, int, date, date, int[], time, time, int, uuid[], uuid) from public, anon;
revoke execute on function public.remove_promotion(uuid) from public, anon;
grant execute on function public.quote_booking(uuid, uuid[], timestamptz) to anon, authenticated;
grant execute on function public.salon_promotions(uuid) to anon, authenticated;
grant execute on function public.save_promotion(uuid, text, text, int, date, date, int[], time, time, int, uuid[], uuid) to authenticated;
grant execute on function public.remove_promotion(uuid) to authenticated;
