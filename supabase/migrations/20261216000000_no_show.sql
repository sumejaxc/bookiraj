-- A booking is assumed to have been kept. When the client did not come, a
-- member of the salon marks it (and can undo that). Only the salon sees this.
alter table public.bookings add column no_show_at timestamptz;

create or replace function public.set_no_show(p_booking_id uuid, p_no_show boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_b public.bookings%rowtype;
begin
  select * into v_b from public.bookings where id = p_booking_id for update;
  -- Not a member, or not a booking at all, answers the same: not_allowed.
  if not found or (select auth.uid()) is null or not public.is_salon_member(v_b.salon_id) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  -- Only a confirmed booking whose time has come can be a no-show.
  if v_b.status <> 'confirmed' or (p_no_show and v_b.starts_at > now()) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  update public.bookings
     set no_show_at = case when p_no_show then coalesce(no_show_at, now()) else null end
   where id = p_booking_id;
end;
$$;

revoke execute on function public.set_no_show(uuid, boolean) from public, anon;
grant execute on function public.set_no_show(uuid, boolean) to authenticated;
