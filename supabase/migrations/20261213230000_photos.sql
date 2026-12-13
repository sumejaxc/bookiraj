-- Salon gallery photos and the public salon-photos storage bucket.

create table public.salon_photos (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  path text not null,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index salon_photos_salon_id_idx on public.salon_photos (salon_id);

alter table public.salon_photos enable row level security;

grant select on public.salon_photos to anon;
grant select, insert, update, delete on public.salon_photos to authenticated;

create policy salon_photos_select on public.salon_photos for select to anon, authenticated
  using (true);
create policy salon_photos_insert on public.salon_photos for insert to authenticated
  with check ((select public.is_salon_owner(salon_id)));
create policy salon_photos_update on public.salon_photos for update to authenticated
  using ((select public.is_salon_owner(salon_id)))
  with check ((select public.is_salon_owner(salon_id)));
create policy salon_photos_delete on public.salon_photos for delete to authenticated
  using ((select public.is_salon_owner(salon_id)));

-- Public bucket: object paths are {salon_id}/gallery/{uuid}.jpg and
-- {salon_id}/staff/{uuid}.jpg; only that salon's owner may write.
insert into storage.buckets (id, name, public)
values ('salon-photos', 'salon-photos', true)
on conflict (id) do update set public = true;

create policy salon_photos_objects_select on storage.objects for select to anon, authenticated
  using (bucket_id = 'salon-photos');
create policy salon_photos_objects_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'salon-photos'
    and (select public.is_salon_owner(((storage.foldername(name))[1])::uuid)));
create policy salon_photos_objects_update on storage.objects for update to authenticated
  using (bucket_id = 'salon-photos'
    and (select public.is_salon_owner(((storage.foldername(name))[1])::uuid)))
  with check (bucket_id = 'salon-photos'
    and (select public.is_salon_owner(((storage.foldername(name))[1])::uuid)));
create policy salon_photos_objects_delete on storage.objects for delete to authenticated
  using (bucket_id = 'salon-photos'
    and (select public.is_salon_owner(((storage.foldername(name))[1])::uuid)));
