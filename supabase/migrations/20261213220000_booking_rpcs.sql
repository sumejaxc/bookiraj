-- Booking actions: client booking, manual booking, cancel and move.
-- Every booking write goes through these security definer RPCs. Rules are
-- always checked against the server's now(), never a client-supplied time.
-- Errors are raised as P0001 with the error key as the message.

-- Writes a booking the caller has already checked with slot_problem, with
-- its priced services and busy stretches. An overlap that slips past the
-- check (a concurrent booking) hits the exclusion constraint and is reported
-- as slot_taken. Only called from the security definer RPCs below.
create or replace function private.insert_booking(
  p_salon uuid, p_staff uuid, p_service_ids uuid[], p_start timestamptz,
  p_salon_client uuid, p_client_user uuid, p_source text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  begin
    insert into public.bookings (salon_id, staff_id, salon_client_id, client_user_id, source,
                                 starts_at, ends_at, total_price, created_by)
    values (p_salon, p_staff, p_salon_client, p_client_user, p_source,
            p_start, public.booking_client_end(p_service_ids, p_start),
            (select sum(sv.price)
               from unnest(p_service_ids) as u(id)
               join public.services sv on sv.id = u.id),
            (select auth.uid()))
    returning id into v_id;

    insert into public.booking_services (booking_id, position, service_id, price)
    select v_id, u.ord, sv.id, sv.price
      from unnest(p_service_ids) with ordinality as u(id, ord)
      join public.services sv on sv.id = u.id;

    insert into public.booking_busy (booking_id, staff_id, period)
    select v_id, p_staff, b.period from public.booking_segments(p_service_ids, p_start) b;
  exception when exclusion_violation then
    raise exception using message = 'slot_taken', errcode = 'P0001';
  end;

  return v_id;
end;
$$;

revoke execute on function private.insert_booking(uuid, uuid, uuid[], timestamptz, uuid, uuid, text)
  from public, anon, authenticated;

-- A signed-in client books for themselves; name and phone come from profiles.
create or replace function public.create_booking(
  p_salon_id uuid, p_staff_id uuid, p_service_ids uuid[], p_starts_at timestamptz)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_name text;
  v_phone text;
  v_problem text;
  v_client uuid;
begin
  if v_uid is null then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  select p.full_name, p.phone into v_name, v_phone from public.profiles p where p.id = v_uid;
  if not found then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if public.normalize_phone(v_phone) is null then
    raise exception using message = 'invalid_phone', errcode = 'P0001';
  end if;

  -- check before creating or linking a client record
  v_problem := private.slot_problem(p_salon_id, p_staff_id, p_service_ids, p_starts_at, now(), true);
  if v_problem is not null then
    raise exception using message = v_problem, errcode = 'P0001';
  end if;

  v_client := private.resolve_salon_client(p_salon_id, v_uid, v_name, v_phone);
  return private.insert_booking(p_salon_id, p_staff_id, p_service_ids, p_starts_at,
                                v_client, v_uid, 'app');
end;
$$;

-- Salon staff enter a booking by hand. Only the service list and overlap are
-- checked. The booking belongs to the client record's linked user, if any.
create or replace function public.create_manual_booking(
  p_salon_id uuid, p_staff_id uuid, p_service_ids uuid[], p_starts_at timestamptz,
  p_client_name text, p_client_phone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_problem text;
  v_client uuid;
  v_client_user uuid;
begin
  if not public.is_salon_member(p_salon_id) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if public.normalize_phone(p_client_phone) is null then
    raise exception using message = 'invalid_phone', errcode = 'P0001';
  end if;

  v_problem := private.slot_problem(p_salon_id, p_staff_id, p_service_ids, p_starts_at, now(), false);
  if v_problem is not null then
    raise exception using message = v_problem, errcode = 'P0001';
  end if;

  v_client := private.resolve_salon_client(p_salon_id, null, p_client_name, p_client_phone);
  select sc.user_id into v_client_user from public.salon_clients sc where sc.id = v_client;
  return private.insert_booking(p_salon_id, p_staff_id, p_service_ids, p_starts_at,
                                v_client, v_client_user, 'manual');
end;
$$;

-- Members cancel any time; the client only up to cancel_cutoff_minutes before
-- the start. Cancelling an already cancelled booking changes nothing.
create or replace function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_b public.bookings%rowtype;
  v_member bool;
  v_cutoff int;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found or v_uid is null then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  v_member := public.is_salon_member(v_b.salon_id);
  if not v_member and v_b.client_user_id is distinct from v_uid then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if v_b.status = 'cancelled' then
    return;
  end if;
  if not v_member then
    select s.cancel_cutoff_minutes into v_cutoff from public.salons s where s.id = v_b.salon_id;
    if now() > v_b.starts_at - make_interval(mins => v_cutoff) then
      raise exception using message = 'cancel_too_late', errcode = 'P0001';
    end if;
  end if;

  update public.bookings
     set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid
   where id = p_booking_id;
  delete from public.booking_busy where booking_id = p_booking_id;
end;
$$;

-- Members move a confirmed booking to another time and/or staff member with
-- the same services. Only the service list and overlap are checked; the
-- booking's own old busy stretches do not block the move.
create or replace function public.move_booking(
  p_booking_id uuid, p_staff_id uuid, p_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.bookings%rowtype;
  v_service_ids uuid[];
  v_problem text;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  if not found
     or not public.is_salon_member(v_b.salon_id)
     or v_b.status <> 'confirmed' then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;

  select array_agg(bs.service_id order by bs.position) into v_service_ids
    from public.booking_services bs where bs.booking_id = p_booking_id;

  -- free the old stretches first; any error below rolls this back
  delete from public.booking_busy where booking_id = p_booking_id;

  v_problem := private.slot_problem(v_b.salon_id, p_staff_id, v_service_ids, p_starts_at, now(), false);
  if v_problem is not null then
    raise exception using message = v_problem, errcode = 'P0001';
  end if;

  begin
    update public.bookings
       set staff_id = p_staff_id,
           starts_at = p_starts_at,
           ends_at = public.booking_client_end(v_service_ids, p_starts_at),
           reminder_queued_at = null -- new time, new reminder
     where id = p_booking_id;

    insert into public.booking_busy (booking_id, staff_id, period)
    select p_booking_id, p_staff_id, b.period
      from public.booking_segments(v_service_ids, p_starts_at) b;
  exception when exclusion_violation then
    raise exception using message = 'slot_taken', errcode = 'P0001';
  end;
end;
$$;

revoke execute on function public.create_booking(uuid, uuid, uuid[], timestamptz)
  from public, anon;
revoke execute on function public.create_manual_booking(uuid, uuid, uuid[], timestamptz, text, text)
  from public, anon;
revoke execute on function public.cancel_booking(uuid) from public, anon;
revoke execute on function public.move_booking(uuid, uuid, timestamptz) from public, anon;
grant execute on function public.create_booking(uuid, uuid, uuid[], timestamptz) to authenticated;
grant execute on function public.create_manual_booking(uuid, uuid, uuid[], timestamptz, text, text)
  to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.move_booking(uuid, uuid, timestamptz) to authenticated;
