-- Reviews: one per visit that happened, about the salon. Public to read.
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  booking_id uuid unique references public.bookings on delete set null,
  author_name text not null,
  staff_name text,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index reviews_salon_id_idx on public.reviews (salon_id, created_at desc);

alter table public.reviews enable row level security;
-- Read only: rows are written by create_review.
revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
create policy reviews_select on public.reviews for select to anon, authenticated using (true);

create function public.create_review(p_booking_id uuid, p_rating int, p_comment text default null)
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
  insert into public.reviews (salon_id, booking_id, author_name, staff_name, rating, comment)
  values (b.salon_id, b.id, coalesce(nullif(v_name, ''), 'Klijent'), v_staff, p_rating, nullif(trim(p_comment), ''))
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.create_review(uuid, int, text) from public, anon;
grant execute on function public.create_review(uuid, int, text) to authenticated;
