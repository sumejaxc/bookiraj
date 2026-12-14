-- A package's price applies whenever all its services are booked together,
-- also when they were picked one by one. Each service counts for one package
-- only; the bigger saving goes first. Mirrored in src/lib/deals.ts.
create function private.booking_total(p_salon uuid, p_service_ids uuid[])
returns numeric
language plpgsql
stable
set search_path = ''
as $$
declare
  v_left uuid[] := p_service_ids;
  v_total numeric;
  r record;
begin
  select sum(sv.price) into v_total
    from unnest(p_service_ids) as u(id) join public.services sv on sv.id = u.id;

  for r in
    select array_agg(ps.service_id) as ids, sum(sv.price) - p.price as saving
      from public.packages p
      join public.package_services ps on ps.package_id = p.id
      join public.services sv on sv.id = ps.service_id
     where p.salon_id = p_salon and p.active
     group by p.id, p.price
    having sum(sv.price) > p.price
     order by sum(sv.price) - p.price desc, p.id
  loop
    if r.ids <@ v_left then
      v_total := v_total - r.saving;
      v_left := array(select x from unnest(v_left) as x where x <> all (r.ids));
    end if;
  end loop;
  return v_total;
end;
$$;

revoke execute on function private.booking_total(uuid, uuid[]) from public, anon, authenticated;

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
            private.booking_total(p_salon, p_service_ids),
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

