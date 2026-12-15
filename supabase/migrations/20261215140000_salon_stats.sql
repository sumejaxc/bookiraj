-- Numbers for the salon's Statistika screen. Both run with the caller's own rights, so only
-- members of the salon get anything back. "Income" counts visits that have already happened.

create function public.salon_stats(p_salon_id uuid, p_from timestamptz, p_to timestamptz)
returns table (staff_id uuid, staff_name text, weekday int, bookings int, income numeric, cancelled int)
language sql stable security invoker set search_path = ''
as $$
  select b.staff_id, s.display_name,
         (extract(isodow from b.starts_at at time zone 'Europe/Sarajevo'))::int,
         (count(*) filter (where b.status = 'confirmed' and b.starts_at < now()))::int,
         coalesce(sum(b.total_price) filter (where b.status = 'confirmed' and b.starts_at < now()), 0),
         (count(*) filter (where b.status = 'cancelled'))::int
    from public.bookings b
    join public.staff s on s.id = b.staff_id
   where b.salon_id = p_salon_id and b.starts_at >= p_from and b.starts_at < p_to
   group by b.staff_id, s.display_name, 3;
$$;

-- Clients whose first visit here fell in the period.
create function public.salon_new_clients(p_salon_id uuid, p_from timestamptz, p_to timestamptz)
returns int
language sql stable security invoker set search_path = ''
as $$
  select count(*)::int from (
    select b.salon_client_id
      from public.bookings b
     where b.salon_id = p_salon_id and b.status = 'confirmed'
     group by b.salon_client_id
    having min(b.starts_at) >= p_from and min(b.starts_at) < p_to and min(b.starts_at) < now()
  ) first_visits;
$$;

revoke execute on function public.salon_stats(uuid, timestamptz, timestamptz) from public, anon;
revoke execute on function public.salon_new_clients(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.salon_stats(uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.salon_new_clients(uuid, timestamptz, timestamptz) to authenticated;
