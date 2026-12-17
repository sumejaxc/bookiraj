-- A no-show is not a visit and brings no income: leave it out of the client list and the statistics.

create or replace function public.client_list(p_salon_id uuid)
returns table (
  id uuid, full_name text, phone text, has_app boolean,
  visits int, spent numeric, last_visit timestamptz, next_visit timestamptz, cancelled int
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.full_name, c.phone, c.user_id is not null,
         (count(b.id) filter (where b.status = 'confirmed' and b.no_show_at is null and b.starts_at < now()))::int,
         coalesce(sum(b.total_price) filter (where b.status = 'confirmed' and b.no_show_at is null and b.starts_at < now()), 0),
         max(b.starts_at) filter (where b.status = 'confirmed' and b.no_show_at is null and b.starts_at < now()),
         min(b.starts_at) filter (where b.status = 'confirmed' and b.starts_at >= now()),
         (count(b.id) filter (where b.status = 'cancelled'))::int
    from public.salon_clients c
    left join public.bookings b on b.salon_client_id = c.id
   where c.salon_id = p_salon_id
   group by c.id;
$$;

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
   where b.salon_id = p_salon_id and b.starts_at >= p_from and b.starts_at < p_to
   group by b.staff_id, s.display_name, 3;
$$;

create or replace function public.salon_new_clients(p_salon_id uuid, p_from timestamptz, p_to timestamptz)
returns int
language sql stable security invoker set search_path = ''
as $$
  select count(*)::int from (
    select b.salon_client_id
      from public.bookings b
     where b.salon_id = p_salon_id and b.status = 'confirmed' and b.no_show_at is null
     group by b.salon_client_id
    having min(b.starts_at) >= p_from and min(b.starts_at) < p_to and min(b.starts_at) < now()
  ) first_visits;
$$;
