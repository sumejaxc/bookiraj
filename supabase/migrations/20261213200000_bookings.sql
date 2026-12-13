-- Bookings, busy stretches and the no-double-booking constraint.

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  staff_id uuid not null references public.staff,
  salon_client_id uuid not null references public.salon_clients,
  client_user_id uuid references auth.users on delete set null,
  source text not null check (source in ('app', 'manual')),
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  starts_at timestamptz not null,
  ends_at timestamptz not null, -- client-facing end
  total_price numeric(8,2) not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users on delete set null,
  reminder_queued_at timestamptz,
  check (ends_at > starts_at)
);
create index bookings_salon_starts_idx on public.bookings (salon_id, starts_at);
create index bookings_staff_starts_idx on public.bookings (staff_id, starts_at);
create index bookings_client_user_idx on public.bookings (client_user_id, starts_at)
  where client_user_id is not null;
create index bookings_salon_client_idx on public.bookings (salon_client_id);

create table public.booking_services (
  booking_id uuid not null references public.bookings on delete cascade,
  position int not null,
  service_id uuid not null references public.services,
  price numeric(8,2) not null,
  primary key (booking_id, position)
);
create index booking_services_service_idx on public.booking_services (service_id);

create table public.booking_busy (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings on delete cascade,
  staff_id uuid not null references public.staff,
  period tstzrange not null,
  exclude using gist (staff_id with =, period with &&)
);
create index booking_busy_booking_idx on public.booking_busy (booking_id);

alter table public.bookings enable row level security;
alter table public.booking_services enable row level security;
alter table public.booking_busy enable row level security;

-- Reads only; every write goes through security definer RPCs.
revoke all on public.bookings, public.booking_services, public.booking_busy from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.bookings, public.booking_services, public.booking_busy from authenticated;

create policy bookings_select on public.bookings for select to authenticated
  using ((select public.is_salon_member(salon_id)) or client_user_id = (select auth.uid()));

create policy booking_services_select on public.booking_services for select to authenticated
  using (exists (
    select 1 from public.bookings b
     where b.id = booking_id
       and ((select public.is_salon_member(b.salon_id)) or b.client_user_id = (select auth.uid()))));

create policy booking_busy_select on public.booking_busy for select to authenticated
  using (exists (
    select 1 from public.bookings b
     where b.id = booking_id and (select public.is_salon_member(b.salon_id))));

-- Busy stretches a sequence of services occupies for the staff member.
create or replace function public.booking_segments(p_service_ids uuid[], p_start timestamptz)
returns table(period tstzrange)
language plpgsql
stable
set search_path = ''
as $$
declare
  t timestamptz := p_start;
  s record;
  r tstzrange[] := '{}';
  v_work timestamptz;
  v_cleanup int := 0;
begin
  for s in
    select sv.work_minutes, sv.wait_minutes, sv.finish_minutes, sv.cleanup_minutes
      from unnest(p_service_ids) with ordinality as u(id, ord)
      join public.services sv on sv.id = u.id
     order by u.ord
  loop
    v_work := t + make_interval(mins => s.work_minutes);
    r := r || tstzrange(t, v_work, '[)');
    t := v_work;
    if s.wait_minutes > 0 and s.finish_minutes > 0 then
      r := r || tstzrange(t + make_interval(mins => s.wait_minutes),
                          t + make_interval(mins => s.wait_minutes + s.finish_minutes), '[)');
    end if;
    t := t + make_interval(mins => s.wait_minutes + s.finish_minutes);
    v_cleanup := s.cleanup_minutes;
  end loop;

  if cardinality(r) = 0 then
    return;
  end if;
  -- extend the last busy stretch by the last service's cleanup
  r[cardinality(r)] := tstzrange(lower(r[cardinality(r)]),
    upper(r[cardinality(r)]) + make_interval(mins => v_cleanup), '[)');

  return query
    select m from unnest((select range_agg(x) from unnest(r) x)) m order by lower(m);
end;
$$;

-- When the client is done (without cleanup).
create or replace function public.booking_client_end(p_service_ids uuid[], p_start timestamptz)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select p_start + make_interval(
    mins => coalesce(sum(sv.work_minutes + sv.wait_minutes + sv.finish_minutes), 0)::int)
    from unnest(p_service_ids) as u(id)
    join public.services sv on sv.id = u.id;
$$;
