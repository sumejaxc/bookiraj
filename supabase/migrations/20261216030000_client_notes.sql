-- The salon's private notes on a client (hair colour, what they usually have, preferences).
-- Only members of the salon can read or write them; clients never see them.
alter table public.salon_clients add column notes text check (char_length(notes) <= 2000);
grant update (notes) on public.salon_clients to authenticated;

-- Statistics are for the owner only (they show income per hairdresser).
create or replace function public.salon_stats(p_salon_id uuid, p_from timestamptz, p_to timestamptz)
returns table (staff_id uuid, staff_name text, weekday int, bookings int, income numeric, cancelled int)
language sql stable security invoker set search_path = ''
as $$
  select b.staff_id, s.display_name,
         (extract(isodow from b.starts_at at time zone 'Europe/Sarajevo'))::int,
         (count(*) filter (where b.status = 'confirmed' and b.no_show_at is null and b.starts_at < now()))::int,
         coalesce(sum(b.total_price) filter (where b.status = 'confirmed' and b.no_show_at is null and b.starts_at < now()), 0),
         (count(*) filter (where b.status = 'cancelled'))::int
    from public.bookings b
    join public.staff s on s.id = b.staff_id
   where b.salon_id = p_salon_id and (select public.is_salon_owner(p_salon_id))
     and b.starts_at >= p_from and b.starts_at < p_to
   group by b.staff_id, s.display_name, 3;
$$;

create or replace function public.salon_new_clients(p_salon_id uuid, p_from timestamptz, p_to timestamptz)
returns int
language sql stable security invoker set search_path = ''
as $$
  select count(*)::int from (
    select b.salon_client_id
      from public.bookings b
     where b.salon_id = p_salon_id and (select public.is_salon_owner(p_salon_id))
       and b.status = 'confirmed' and b.no_show_at is null
     group by b.salon_client_id
    having min(b.starts_at) >= p_from and min(b.starts_at) < p_to and min(b.starts_at) < now()
  ) first_visits;
$$;
