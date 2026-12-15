-- One row per client of a salon, with what they have booked. Runs with the caller's own rights,
-- so only members of the salon get anything back.

create function public.client_list(p_salon_id uuid)
returns table (
  id uuid, full_name text, phone text, has_app boolean,
  visits int, spent numeric, last_visit timestamptz, next_visit timestamptz, cancelled int
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.full_name, c.phone, c.user_id is not null,
         (count(b.id) filter (where b.status = 'confirmed' and b.starts_at < now()))::int,
         coalesce(sum(b.total_price) filter (where b.status = 'confirmed' and b.starts_at < now()), 0),
         max(b.starts_at) filter (where b.status = 'confirmed' and b.starts_at < now()),
         min(b.starts_at) filter (where b.status = 'confirmed' and b.starts_at >= now()),
         (count(b.id) filter (where b.status = 'cancelled'))::int
    from public.salon_clients c
    left join public.bookings b on b.salon_client_id = c.id
   where c.salon_id = p_salon_id
   group by c.id;
$$;
revoke execute on function public.client_list(uuid) from public, anon;
grant execute on function public.client_list(uuid) to authenticated;
