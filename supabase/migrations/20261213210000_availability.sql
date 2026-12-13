-- Free times: which starts a salon can offer, and why a given start is not bookable.

-- True only if the list is non-empty, the staff member is an active member of
-- the salon's staff, and every id is an active service of that salon the
-- staff member does. (booking_segments silently drops unknown ids, so this
-- must be checked before trusting its result.)
create or replace function private.can_do_services(
  p_salon uuid, p_staff uuid, p_service_ids uuid[])
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(cardinality(p_service_ids), 0) > 0
     and exists (
       select 1 from public.staff st
        where st.id = p_staff and st.salon_id = p_salon and st.active)
     and not exists (
       select 1 from unnest(p_service_ids) as u(id)
        where u.id is null
           or not exists (
             select 1
               from public.services sv
               join public.staff_services ss
                 on ss.service_id = sv.id and ss.staff_id = p_staff
              where sv.id = u.id and sv.salon_id = p_salon and sv.active));
$$;

revoke execute on function private.can_do_services(uuid, uuid, uuid[])
  from public, anon, authenticated;

-- null if bookable, otherwise the error key. Check order:
-- staff_cannot_do_service, too_soon, too_far, outside_hours, slot_taken.
-- With p_check_rules = false (manual bookings, moves) only the service list
-- and overlap with other bookings are checked. Time off counts as
-- outside_hours (a rule), so staff may still book over it by hand.
create or replace function private.slot_problem(
  p_salon uuid, p_staff uuid, p_service_ids uuid[],
  p_start timestamptz, p_now timestamptz, p_check_rules bool)
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_notice int;
  v_horizon int;
  v_date date;
  v_segs tstzrange[];
  v_lo timestamptz;
  v_hi timestamptz;
begin
  if not private.can_do_services(p_salon, p_staff, p_service_ids) then
    return 'staff_cannot_do_service';
  end if;

  select array_agg(b.period order by lower(b.period)) into v_segs
    from public.booking_segments(p_service_ids, p_start) b;
  v_lo := lower(v_segs[1]);
  v_hi := upper(v_segs[cardinality(v_segs)]);

  if p_check_rules then
    select s.min_notice_minutes, s.booking_horizon_days into v_notice, v_horizon
      from public.salons s where s.id = p_salon;

    if p_start < p_now + make_interval(mins => v_notice) then
      return 'too_soon';
    end if;

    v_date := (p_start at time zone 'Europe/Sarajevo')::date;
    if v_date > (p_now at time zone 'Europe/Sarajevo')::date + v_horizon then
      return 'too_far';
    end if;

    if not exists (
         select 1 from public.working_hours wh
          where wh.staff_id = p_staff
            and wh.weekday = extract(isodow from v_date)
            and (v_date + wh.start_time) at time zone 'Europe/Sarajevo' <= v_lo
            and (v_date + wh.end_time) at time zone 'Europe/Sarajevo' >= v_hi)
       or exists (
         select 1 from public.time_off t, unnest(v_segs) as s(period)
          where t.staff_id = p_staff and t.period && s.period) then
      return 'outside_hours';
    end if;
  end if;

  if exists (
       select 1 from public.booking_busy b, unnest(v_segs) as s(period)
        where b.staff_id = p_staff and b.period && s.period) then
    return 'slot_taken';
  end if;

  return null;
end;
$$;

revoke execute on function private.slot_problem(uuid, uuid, uuid[], timestamptz, timestamptz, bool)
  from public, anon, authenticated;

-- Free starts on a local Europe/Sarajevo date. Security definer so anon can
-- compute free times without reading time_off or booking_busy; it returns
-- only (staff_id, starts_at).
create or replace function public.get_available_slots(
  p_salon_id uuid,
  p_service_ids uuid[],
  p_date date,
  p_staff_id uuid default null,
  p_now timestamptz default now())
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
          and bb.period && tstzrange(c.starts_at + sg.off_lo, c.starts_at + sg.off_hi, '[)'))
   order by c.starts_at, st.id;
$$;

revoke execute on function public.get_available_slots(uuid, uuid[], date, uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.get_available_slots(uuid, uuid[], date, uuid, timestamptz)
  to anon, authenticated;
