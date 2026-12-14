-- A client's note to the salon on a booking, and a rating for the hairdresser.

alter table public.bookings add column note text check (char_length(note) <= 500);

-- The client writes or changes the note until the visit starts.
create function public.set_booking_note(p_booking_id uuid, p_note text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.bookings set note = nullif(trim(p_note), '')
   where id = p_booking_id and client_user_id = (select auth.uid())
     and status = 'confirmed' and starts_at > now();
  if not found then
    raise exception using message = 'not_allowed', errcode = 'P0001';
  end if;
end $$;
revoke execute on function public.set_booking_note(uuid, text) from public, anon;
grant execute on function public.set_booking_note(uuid, text) to authenticated;

alter table public.reviews
  add column staff_id uuid references public.staff on delete set null,
  add column staff_rating smallint check (staff_rating between 1 and 5);
create index reviews_staff_id_idx on public.reviews (staff_id);

drop function public.create_review(uuid, int, text);
create function public.create_review(
  p_booking_id uuid, p_rating int, p_comment text default null, p_staff_rating int default null)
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
  insert into public.reviews (salon_id, booking_id, author_name, staff_name, staff_id, rating, staff_rating, comment)
  values (b.salon_id, b.id, coalesce(nullif(v_name, ''), 'Klijent'), v_staff, b.staff_id, p_rating, p_staff_rating,
          nullif(trim(p_comment), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.create_review(uuid, int, text, int) from public, anon;
grant execute on function public.create_review(uuid, int, text, int) to authenticated;
