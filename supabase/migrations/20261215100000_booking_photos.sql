-- Photos a client attaches to a booking ("this is the cut I want"), seen by the client and the salon.

alter table public.bookings
  add column photos text[] not null default '{}' check (cardinality(photos) <= 3);

-- Private bucket: paths are {client user id}/{uuid}.jpg. Only that client writes; reading is
-- for the client and for members of the salon the photo is attached to.
insert into storage.buckets (id, name, public)
values ('booking-photos', 'booking-photos', false)
on conflict (id) do update set public = false;

create policy booking_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'booking-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy booking_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'booking-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy booking_photos_select on storage.objects for select to authenticated
  using (
    bucket_id = 'booking-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.bookings b
         where name = any (b.photos) and (select public.is_salon_member(b.salon_id))
      )
    )
  );

-- The client sets the photos until the visit starts. Each must be in the client's own folder.
create function public.set_booking_photos(p_booking_id uuid, p_paths text[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  uid text := (select auth.uid())::text;
  p text;
begin
  foreach p in array coalesce(p_paths, '{}') loop
    if split_part(p, '/', 1) <> uid or p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' then
      raise exception using message = 'not_allowed', errcode = 'P0001';
    end if;
  end loop;
  update public.bookings set photos = coalesce(p_paths, '{}')
   where id = p_booking_id and client_user_id = (select auth.uid())
     and status = 'confirmed' and starts_at > now();
  if not found then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
end $$;
revoke execute on function public.set_booking_photos(uuid, text[]) from public, anon;
grant execute on function public.set_booking_photos(uuid, text[]) to authenticated;
