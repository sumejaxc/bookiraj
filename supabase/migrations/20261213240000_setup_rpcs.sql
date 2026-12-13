-- Atomic replace operations for salon setup (owner only).

create function public.replace_working_hours(p_staff_id uuid, p_rows jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_salon uuid;
  r jsonb;
  v_wd int; v_start time; v_end time;
begin
  select salon_id into v_salon from public.staff where id = p_staff_id;
  if v_salon is null or not public.is_salon_owner(v_salon) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'invalid_hours' using errcode = 'P0001';
  end if;
  delete from public.working_hours where staff_id = p_staff_id;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_wd := (r->>'weekday')::int;
    v_start := (r->>'start')::time;
    v_end := (r->>'end')::time;
    if v_wd is null or v_wd not between 1 and 7 or v_start is null or v_end is null
       or v_start >= v_end then
      raise exception 'invalid_hours' using errcode = 'P0001';
    end if;
    insert into public.working_hours (staff_id, weekday, start_time, end_time)
    values (p_staff_id, v_wd, v_start, v_end);
  end loop;
end;
$$;

create function public.set_service_staff(p_service_id uuid, p_staff_ids uuid[])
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
  if exists (
    select 1 from unnest(p_staff_ids) sid
    where not exists (select 1 from public.staff st where st.id = sid and st.salon_id = v_salon)
  ) then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  delete from public.staff_services where service_id = p_service_id;
  insert into public.staff_services (staff_id, service_id)
  select distinct sid, p_service_id from unnest(p_staff_ids) sid;
end;
$$;

create function public.set_staff_services(p_staff_id uuid, p_service_ids uuid[])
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
  delete from public.staff_services where staff_id = p_staff_id;
  insert into public.staff_services (staff_id, service_id)
  select p_staff_id, sid from (select distinct unnest(p_service_ids) as sid) x;
end;
$$;

revoke execute on function public.replace_working_hours(uuid, jsonb) from public, anon;
revoke execute on function public.set_service_staff(uuid, uuid[]) from public, anon;
revoke execute on function public.set_staff_services(uuid, uuid[]) from public, anon;
grant execute on function public.replace_working_hours(uuid, jsonb) to authenticated;
grant execute on function public.set_service_staff(uuid, uuid[]) to authenticated;
grant execute on function public.set_staff_services(uuid, uuid[]) to authenticated;
