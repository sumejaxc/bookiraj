-- Salons with at least one free start time on a day, within a part of the day.
create function public.salons_with_free_time(p_date date, p_from time default '00:00', p_to time default '23:59')
returns setof uuid
language sql stable security invoker set search_path = ''
as $$
  select s.id from public.salons s
  where exists (
    select 1
    from public.services sv
    cross join lateral public.get_available_slots(s.id, array[sv.id], p_date) g
    where sv.salon_id = s.id and sv.active
      and (g.starts_at at time zone 'Europe/Sarajevo')::time between p_from and p_to
  );
$$;
grant execute on function public.salons_with_free_time(date, time, time) to anon, authenticated;
