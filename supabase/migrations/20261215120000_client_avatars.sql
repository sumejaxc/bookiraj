-- A client's own picture, shown to the salons they book with.

alter table public.profiles add column avatar_path text;

-- Private bucket: paths are {client user id}/{uuid}.jpg. Only that client writes.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', false)
on conflict (id) do update set public = false;

-- Whether the signed-in person is a member of a salon this picture's owner has booked with.
-- A function, so the check can read profiles and bookings that the person's own rights hide.
create function public.can_see_avatar(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.profiles p
      join public.bookings b on b.client_user_id = p.id
     where p.avatar_path = p_path
       and public.is_salon_member(b.salon_id)
  );
$$;
revoke execute on function public.can_see_avatar(text) from public, anon;
grant execute on function public.can_see_avatar(text) to authenticated;

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatars_select on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.can_see_avatar(name)))
  );

-- The client sets their own picture (or clears it with null).
create function public.set_my_avatar(p_path text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_path is not null and (split_part(p_path, '/', 1) <> (select auth.uid())::text
      or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$') then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  update public.profiles set avatar_path = p_path where id = (select auth.uid());
end $$;
revoke execute on function public.set_my_avatar(text) from public, anon;
grant execute on function public.set_my_avatar(text) to authenticated;

-- The pictures of the clients behind some bookings, for salon members only.
create function public.booking_avatars(p_booking_ids uuid[])
returns table (booking_id uuid, path text)
language sql stable security definer set search_path = ''
as $$
  select b.id, p.avatar_path
    from public.bookings b
    join public.profiles p on p.id = b.client_user_id
   where b.id = any (p_booking_ids)
     and p.avatar_path is not null
     and public.is_salon_member(b.salon_id);
$$;
revoke execute on function public.booking_avatars(uuid[]) from public, anon;
grant execute on function public.booking_avatars(uuid[]) to authenticated;
