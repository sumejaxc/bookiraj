-- How many free start times each day has, for the booking calendar.
create function public.get_free_days(
  p_salon_id uuid, p_service_ids uuid[], p_from date, p_days int, p_staff_id uuid default null)
returns table(day date, free int)
language sql stable security invoker set search_path = ''
as $$
  select p_from + n, count(distinct g.starts_at)::int
  from generate_series(0, least(p_days, 62) - 1) as n
  cross join lateral public.get_available_slots(p_salon_id, p_service_ids, p_from + n, p_staff_id) g
  group by n
  order by n;
$$;
grant execute on function public.get_free_days(uuid, uuid[], date, int, uuid) to anon, authenticated;
