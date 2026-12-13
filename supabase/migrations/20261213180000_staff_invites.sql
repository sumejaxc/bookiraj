-- Hairdresser invites: the owner invites an email for a staff member; when
-- someone signs in with that verified email, claim_staff_invites() links them.

create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  staff_id uuid not null references public.staff on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create index staff_invites_salon_id_idx on public.staff_invites (salon_id);
create index staff_invites_staff_id_idx on public.staff_invites (staff_id);
create index staff_invites_open_email_idx on public.staff_invites (lower(email))
  where accepted_at is null;

alter table public.staff_invites enable row level security;
revoke all on public.staff_invites from anon;
grant select, insert, update, delete on public.staff_invites to authenticated;

-- owners of the salon only; the staff member must belong to that salon
create policy staff_invites_select on public.staff_invites for select to authenticated
  using (public.is_salon_owner(salon_id));
create policy staff_invites_insert on public.staff_invites for insert to authenticated
  with check (
    public.is_salon_owner(salon_id)
    and exists (select 1 from public.staff st
                where st.id = staff_id and st.salon_id = staff_invites.salon_id)
  );
create policy staff_invites_update on public.staff_invites for update to authenticated
  using (public.is_salon_owner(salon_id))
  with check (
    public.is_salon_owner(salon_id)
    and exists (select 1 from public.staff st
                where st.id = staff_id and st.salon_id = staff_invites.salon_id)
  );
create policy staff_invites_delete on public.staff_invites for delete to authenticated
  using (public.is_salon_owner(salon_id));

create function public.claim_staff_invites() returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_inv record;
  v_count int := 0;
begin
  if v_uid is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;

  select email into v_email from auth.users
  where id = v_uid and email_confirmed_at is not null;
  if v_email is null then
    return 0;
  end if;

  for v_inv in
    select i.id, i.salon_id, i.staff_id
    from public.staff_invites i
    where i.accepted_at is null and lower(i.email) = lower(v_email)
    for update
  loop
    update public.staff set user_id = v_uid
    where id = v_inv.staff_id and salon_id = v_inv.salon_id;

    -- never downgrade an existing membership (e.g. an owner)
    insert into public.salon_members (salon_id, user_id, role)
    values (v_inv.salon_id, v_uid, 'staff')
    on conflict (salon_id, user_id) do nothing;

    update public.staff_invites set accepted_at = now() where id = v_inv.id;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
revoke execute on function public.claim_staff_invites() from public, anon;
grant execute on function public.claim_staff_invites() to authenticated;
