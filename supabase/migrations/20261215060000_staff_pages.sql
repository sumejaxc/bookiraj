-- Hairdresser pages: photos of their work, and their own review comment.

create table public.staff_photos (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff on delete cascade,
  path text not null,
  created_at timestamptz not null default now()
);
create index staff_photos_staff_id_idx on public.staff_photos (staff_id, created_at desc);

alter table public.staff_photos enable row level security;
revoke all on public.staff_photos from anon, authenticated;
grant select on public.staff_photos to anon, authenticated;
grant insert, delete on public.staff_photos to authenticated;

create policy staff_photos_select on public.staff_photos for select to anon, authenticated using (true);
create policy staff_photos_insert on public.staff_photos for insert to authenticated
  with check (exists (select 1 from public.staff st
                      where st.id = staff_id and (select public.is_salon_owner(st.salon_id))));
create policy staff_photos_delete on public.staff_photos for delete to authenticated
  using (exists (select 1 from public.staff st
                 where st.id = staff_id and (select public.is_salon_owner(st.salon_id))));

alter table public.reviews add column staff_comment text check (char_length(staff_comment) <= 1000);

drop function public.create_review(uuid, int, text, int);
create function public.create_review(
  p_booking_id uuid, p_rating int, p_comment text default null,
  p_staff_rating int default null, p_staff_comment text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b public.bookings%rowtype;
  v_name text;
  v_staff text;
  v_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id;
  if v_uid is null or not found or b.client_user_id is distinct from v_uid
     or b.status <> 'confirmed' or b.ends_at > now() then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
  if exists (select 1 from public.reviews where booking_id = p_booking_id) then
    raise exception using message = 'already_reviewed', errcode = 'P0001';
  end if;
  -- "Ana Kovač" is shown as "Ana K."
  select trim(split_part(full_name, ' ', 1) || ' ' ||
           coalesce(left(nullif(split_part(full_name, ' ', 2), ''), 1) || '.', ''))
    into v_name from public.profiles where id = v_uid;
  select display_name into v_staff from public.staff where id = b.staff_id;
  insert into public.reviews (salon_id, booking_id, author_name, staff_name, staff_id, rating, comment, staff_rating, staff_comment)
  values (b.salon_id, b.id, coalesce(nullif(v_name, ''), 'Klijent'), v_staff, b.staff_id,
          p_rating, nullif(trim(p_comment), ''), p_staff_rating, nullif(trim(p_staff_comment), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.create_review(uuid, int, text, int, text) from public, anon;
grant execute on function public.create_review(uuid, int, text, int, text) to authenticated;
