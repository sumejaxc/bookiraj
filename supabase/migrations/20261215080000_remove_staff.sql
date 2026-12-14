-- The owner removes a worker. The row stays, switched off, so that past
-- appointments and reviews keep the name. Refused while they still have
-- appointments coming, which have to be moved or cancelled first.
create function public.remove_staff(p_staff_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.staff%rowtype;
begin
  select * into v_staff from public.staff where id = p_staff_id for update;
  if not found or not public.is_salon_owner(v_staff.salon_id) then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if exists (select 1 from public.bookings
              where staff_id = p_staff_id and status = 'confirmed' and ends_at > now()) then
    raise exception using message = 'staff_has_bookings', errcode = 'P0001';
  end if;

  update public.staff set active = false, user_id = null where id = p_staff_id;
  delete from public.staff_invites where staff_id = p_staff_id;
  -- Their account loses access to the salon; an owner keeps it.
  delete from public.salon_members
   where salon_id = v_staff.salon_id and user_id = v_staff.user_id and role = 'staff';
end;
$$;

revoke execute on function public.remove_staff(uuid) from public, anon;
grant execute on function public.remove_staff(uuid) to authenticated;
