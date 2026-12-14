-- Salon packages: several services sold together at the salon's own price.

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text,
  price numeric(8,2) not null check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index packages_salon_id_idx on public.packages (salon_id);

create table public.package_services (
  package_id uuid not null references public.packages on delete cascade,
  position int not null,
  service_id uuid not null references public.services on delete cascade,
  primary key (package_id, service_id)
);
create index package_services_service_idx on public.package_services (service_id);

alter table public.bookings add column package_id uuid references public.packages on delete set null;

alter table public.packages enable row level security;
alter table public.package_services enable row level security;

-- Public read. Creating and editing go through save_package; owners may switch one off.
revoke all on public.packages, public.package_services from anon, authenticated;
grant select on public.packages, public.package_services to anon, authenticated;
grant update (active) on public.packages to authenticated;

create policy packages_select on public.packages for select to anon, authenticated using (true);
create policy packages_update on public.packages for update to authenticated
  using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));
create policy package_services_select on public.package_services for select to anon, authenticated
  using (true);

create function public.save_package(
  p_salon_id uuid, p_name text, p_description text, p_price numeric,
  p_service_ids uuid[], p_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  if not public.is_salon_owner(p_salon_id) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_service_ids), 0) < 2
     or (select count(*) from public.services sv
          where sv.id = any(p_service_ids) and sv.salon_id = p_salon_id and sv.active)
        <> cardinality(p_service_ids) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.packages (salon_id, name, description, price)
    values (p_salon_id, trim(p_name), nullif(trim(p_description), ''), p_price)
    returning id into v_id;
  else
    update public.packages
       set name = trim(p_name), description = nullif(trim(p_description), ''), price = p_price
     where id = v_id and salon_id = p_salon_id;
    if not found then
      raise exception using message = 'not_allowed', errcode = 'P0001';
    end if;
    delete from public.package_services where package_id = v_id;
  end if;

  insert into public.package_services (package_id, position, service_id)
  select v_id, u.ord, u.id from unnest(p_service_ids) with ordinality as u(id, ord);
  return v_id;
end;
$$;

-- Books a package: the same checks as any booking, at the package price.
create function public.create_package_booking(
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
  return v_booking;
end;
$$;

revoke execute on function public.save_package(uuid, text, text, numeric, uuid[], uuid) from public, anon;
revoke execute on function public.create_package_booking(uuid, uuid, timestamptz) from public, anon;
grant execute on function public.save_package(uuid, text, text, numeric, uuid[], uuid) to authenticated;
grant execute on function public.create_package_booking(uuid, uuid, timestamptz) to authenticated;
