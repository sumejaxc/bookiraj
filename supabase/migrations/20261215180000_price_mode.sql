-- How a salon prices its services: the same for everyone ('salon') or per worker ('worker').
-- Worker prices only count in 'worker' mode; switching back and forth loses none of them.

alter table public.salons
  add column price_mode text not null default 'salon' check (price_mode in ('salon', 'worker'));

create or replace function private.service_price(p_service uuid, p_staff uuid)
returns numeric
language sql stable set search_path = ''
as $$
  select case when s.price_mode = 'worker'
              then coalesce((select ss.price from public.staff_services ss where ss.service_id = sv.id and ss.staff_id = p_staff), sv.price)
              else sv.price end
    from public.services sv join public.salons s on s.id = sv.salon_id
   where sv.id = p_service;
$$;
