-- Saved salons, waiting for a free time, moving your own appointment and
-- deleting your account.

create table public.favourites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  salon_id uuid not null references public.salons on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, salon_id)
);
create index favourites_salon_id_idx on public.favourites (salon_id);

create table public.waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  salon_id uuid not null references public.salons on delete cascade,
  staff_id uuid references public.staff on delete cascade,
  service_ids uuid[] not null check (cardinality(service_ids) > 0),
  day date not null,
  created_at timestamptz not null default now(),
  unique (user_id, salon_id, day)
);
create index waitlist_salon_id_idx on public.waitlist (salon_id);
create index waitlist_staff_id_idx on public.waitlist (staff_id);

alter table public.favourites enable row level security;
alter table public.waitlist enable row level security;
revoke all on public.favourites, public.waitlist from anon, authenticated;
grant select, insert, delete on public.favourites, public.waitlist to authenticated;

create policy favourites_own on public.favourites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy waitlist_own on public.waitlist for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Free times, optionally as if the caller's own appointment were not there.
drop function public.get_available_slots(uuid, uuid[], date, uuid, timestamptz);
create function public.get_available_slots(
  p_salon_id uuid,
  p_service_ids uuid[],
  p_date date,
  p_staff_id uuid default null,
  p_now timestamptz default now(),
  p_ignore_booking uuid default null)
returns table(staff_id uuid, starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with salon as (
    select s.slot_step_minutes, s.min_notice_minutes
      from public.salons s
     where s.id = p_salon_id
       and p_date <= (p_now at time zone 'Europe/Sarajevo')::date + s.booking_horizon_days
  ),
  -- busy stretches as absolute offsets from the start (computed once)
  segs as (
    select make_interval(secs => extract(epoch from lower(b.period) - r.t0)) as off_lo,
           make_interval(secs => extract(epoch from upper(b.period) - r.t0)) as off_hi
      from (select '2000-01-01 00:00Z'::timestamptz as t0) r,
           public.booking_segments(p_service_ids, r.t0) b
  ),
  span as (
    select min(sg.off_lo) as off_lo, max(sg.off_hi) as off_hi from segs sg
  ),
  staff as (
    select st.id
      from public.staff st
     where st.salon_id = p_salon_id
       and (p_staff_id is null or st.id = p_staff_id)
       and private.can_do_services(p_salon_id, st.id, p_service_ids)
  )
  select distinct st.id, c.starts_at
    from salon sa
   cross join span sp
    join staff st on true
    join public.working_hours wh
      on wh.staff_id = st.id and wh.weekday = extract(isodow from p_date)
   cross join lateral (
     select (p_date + wh.start_time) at time zone 'Europe/Sarajevo' as lo,
            (p_date + wh.end_time) at time zone 'Europe/Sarajevo' as hi) w
   cross join lateral generate_series(
     p_date + wh.start_time, p_date + wh.end_time,
     make_interval(mins => sa.slot_step_minutes)) as g(local_start)
   cross join lateral (
     select g.local_start at time zone 'Europe/Sarajevo' as starts_at) c
   where c.starts_at + sp.off_lo >= w.lo
     and c.starts_at + sp.off_hi <= w.hi
     and c.starts_at >= p_now + make_interval(mins => sa.min_notice_minutes)
     and not exists (
       select 1 from segs sg
         join public.time_off t
           on t.staff_id = st.id
          and t.period && tstzrange(c.starts_at + sg.off_lo, c.starts_at + sg.off_hi, '[)'))
     and not exists (
       select 1 from segs sg
         join public.booking_busy bb
           on bb.staff_id = st.id
          and bb.period && tstzrange(c.starts_at + sg.off_lo, c.starts_at + sg.off_hi, '[)')
        -- the caller's own appointment does not stand in the way of moving it
        where bb.booking_id is distinct from (
          select mine.id from public.bookings mine
           where mine.id = p_ignore_booking and mine.client_user_id = (select auth.uid())))
   order by c.starts_at, st.id;
$$;

revoke execute on function public.get_available_slots(uuid, uuid[], date, uuid, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function public.get_available_slots(uuid, uuid[], date, uuid, timestamptz, uuid)
  to anon, authenticated;

-- The client moves their appointment to another time with the same worker,
-- as long as it could still be cancelled. The agreed price stays.
create function public.client_move_booking(p_booking_id uuid, p_starts_at timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_b public.bookings%rowtype;
  v_services uuid[];
  v_cutoff int;
  v_problem text;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found or v_b.client_user_id is distinct from (select auth.uid())
     or (select auth.uid()) is null or v_b.status <> 'confirmed' then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  select s.cancel_cutoff_minutes into v_cutoff from public.salons s where s.id = v_b.salon_id;
  if now() > v_b.starts_at - make_interval(mins => v_cutoff) then
    raise exception using message = 'change_too_late', errcode = 'P0001';
  end if;

  select array_agg(bs.service_id order by bs.position) into v_services
    from public.booking_services bs where bs.booking_id = p_booking_id;
  -- free the old stretches first; any error below rolls this back
  delete from public.booking_busy where booking_id = p_booking_id;
  v_problem := private.slot_problem(v_b.salon_id, v_b.staff_id, v_services, p_starts_at, now(), true);
  if v_problem is not null then
    raise exception using message = v_problem, errcode = 'P0001';
  end if;

  begin
    update public.bookings
       set starts_at = p_starts_at,
           ends_at = public.booking_client_end(v_services, p_starts_at),
           reminder_queued_at = null
     where id = p_booking_id;
    insert into public.booking_busy (booking_id, staff_id, period)
    select p_booking_id, v_b.staff_id, b.period
      from public.booking_segments(v_services, p_starts_at) b;
  exception when exclusion_violation then
    raise exception using message = 'slot_taken', errcode = 'P0001';
  end;
end;
$$;

revoke execute on function public.client_move_booking(uuid, timestamptz) from public, anon;
grant execute on function public.client_move_booking(uuid, timestamptz) to authenticated;

-- A salon's record of a deleted client keeps the visit, not the person.
alter table public.salon_clients alter column phone drop not null;

create function public.delete_my_account()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  c_gone constant text := 'Obrisan korisnik';
begin
  if v_uid is null then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  -- A salon must not be left without an owner.
  if exists (select 1 from public.salon_members where user_id = v_uid and role = 'owner') then
    raise exception using message = 'owns_salon', errcode = 'P0001';
  end if;

  delete from public.booking_busy bb using public.bookings b
   where bb.booking_id = b.id and b.client_user_id = v_uid
     and b.status = 'confirmed' and b.starts_at > now();
  update public.bookings set status = 'cancelled', cancelled_at = now()
   where client_user_id = v_uid and status = 'confirmed' and starts_at > now();
  update public.bookings set note = null where client_user_id = v_uid;
  update public.reviews r set author_name = c_gone
    from public.bookings b where r.booking_id = b.id and b.client_user_id = v_uid;
  update public.salon_clients set full_name = c_gone, phone = null where user_id = v_uid;
  delete from public.staff_invites i using auth.users u
   where u.id = v_uid and lower(i.email) = lower(u.email);
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
