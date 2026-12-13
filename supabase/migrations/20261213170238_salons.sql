-- Salon schema, roles and RLS.

create extension if not exists btree_gist with schema extensions;

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  phone text not null,
  locale text not null default 'bs' check (locale in ('bs', 'en')),
  created_at timestamptz not null default now()
);

create table public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  city text,
  description text,
  phone text,
  category text not null default 'hair',
  slot_step_minutes int not null default 15,
  min_notice_minutes int not null default 60,
  booking_horizon_days int not null default 30,
  cancel_cutoff_minutes int not null default 120,
  created_at timestamptz not null default now()
);

-- Members-only salon details (not readable by the public).
create table public.salon_private (
  salon_id uuid primary key references public.salons on delete cascade,
  notification_email text
);

create table public.salon_members (
  salon_id uuid not null references public.salons on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  primary key (salon_id, user_id)
);
create index salon_members_user_id_idx on public.salon_members (user_id);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  user_id uuid references auth.users on delete set null,
  display_name text not null,
  photo_path text,
  active boolean not null default true
);
create index staff_salon_id_idx on public.staff (salon_id);
create index staff_user_id_idx on public.staff (user_id);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  name text not null,
  price numeric(8, 2) not null,
  work_minutes int not null check (work_minutes > 0),
  wait_minutes int not null default 0 check (wait_minutes >= 0),
  finish_minutes int not null default 0 check (finish_minutes >= 0),
  cleanup_minutes int not null default 0 check (cleanup_minutes >= 0),
  active boolean not null default true,
  check (wait_minutes > 0 or finish_minutes = 0)
);
create index services_salon_id_idx on public.services (salon_id);

create table public.staff_services (
  staff_id uuid not null references public.staff on delete cascade,
  service_id uuid not null references public.services on delete cascade,
  primary key (staff_id, service_id)
);
create index staff_services_service_id_idx on public.staff_services (service_id);

create table public.working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- ISO, 1 = Monday
  start_time time not null,
  end_time time not null,
  check (start_time < end_time)
);
create index working_hours_staff_id_idx on public.working_hours (staff_id);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff on delete cascade,
  period tstzrange not null,
  note text
);
create index time_off_staff_id_idx on public.time_off (staff_id);

-- ------------------------------------------------------------- functions

create function public.is_salon_member(p_salon uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.salon_members
    where salon_id = p_salon and user_id = (select auth.uid())
  );
$$;

create function public.is_salon_owner(p_salon uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.salon_members
    where salon_id = p_salon and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

create function public.create_salon(p_name text, p_city text, p_address text, p_phone text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_salon uuid;
begin
  if v_uid is null then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  insert into public.salons (name, city, address, phone)
  values (p_name, p_city, p_address, p_phone)
  returning id into v_salon;
  insert into public.salon_members (salon_id, user_id, role)
  values (v_salon, v_uid, 'owner');
  insert into public.salon_private (salon_id) values (v_salon);
  return v_salon;
end;
$$;
revoke execute on function public.create_salon(text, text, text, text) from public, anon;
grant execute on function public.create_salon(text, text, text, text) to authenticated;

-- profile row on sign-up, from raw_user_meta_data
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, locale)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    case when new.raw_user_meta_data->>'locale' in ('bs', 'en')
         then new.raw_user_meta_data->>'locale' else 'bs' end
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------ RLS

alter table public.profiles enable row level security;
alter table public.salons enable row level security;
alter table public.salon_private enable row level security;
alter table public.salon_members enable row level security;
alter table public.staff enable row level security;
alter table public.services enable row level security;
alter table public.staff_services enable row level security;
alter table public.working_hours enable row level security;
alter table public.time_off enable row level security;

grant select on public.salons, public.staff, public.services,
  public.staff_services, public.working_hours to anon;
grant select, insert, update, delete on public.profiles, public.salons,
  public.salon_private, public.salon_members, public.staff, public.services,
  public.staff_services, public.working_hours, public.time_off to authenticated;

-- profiles: own row only
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- salons: public read; owners update/delete (creation goes through create_salon)
create policy salons_select on public.salons for select to anon, authenticated
  using (true);
create policy salons_update on public.salons for update to authenticated
  using (public.is_salon_owner(id)) with check (public.is_salon_owner(id));
create policy salons_delete on public.salons for delete to authenticated
  using (public.is_salon_owner(id));

-- salon_private: members read; owners write
create policy salon_private_select on public.salon_private for select to authenticated
  using (public.is_salon_member(salon_id));
create policy salon_private_insert on public.salon_private for insert to authenticated
  with check (public.is_salon_owner(salon_id));
create policy salon_private_update on public.salon_private for update to authenticated
  using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));

-- salon_members: own rows, plus all rows of salons you belong to
create policy salon_members_select on public.salon_members for select to authenticated
  using (user_id = (select auth.uid()) or public.is_salon_member(salon_id));
create policy salon_members_insert on public.salon_members for insert to authenticated
  with check (public.is_salon_owner(salon_id));
create policy salon_members_update on public.salon_members for update to authenticated
  using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));
create policy salon_members_delete on public.salon_members for delete to authenticated
  using (public.is_salon_owner(salon_id));

-- staff: public read (app filters active); owners write
create policy staff_select on public.staff for select to anon, authenticated
  using (true);
create policy staff_insert on public.staff for insert to authenticated
  with check (public.is_salon_owner(salon_id));
create policy staff_update on public.staff for update to authenticated
  using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));
create policy staff_delete on public.staff for delete to authenticated
  using (public.is_salon_owner(salon_id));

-- services: public read (app filters active); owners write
create policy services_select on public.services for select to anon, authenticated
  using (true);
create policy services_insert on public.services for insert to authenticated
  with check (public.is_salon_owner(salon_id));
create policy services_update on public.services for update to authenticated
  using (public.is_salon_owner(salon_id)) with check (public.is_salon_owner(salon_id));
create policy services_delete on public.services for delete to authenticated
  using (public.is_salon_owner(salon_id));

-- staff_services: public read; owners write (staff and service in their salon)
create policy staff_services_select on public.staff_services for select to anon, authenticated
  using (true);
create policy staff_services_insert on public.staff_services for insert to authenticated
  with check (
    exists (
      select 1 from public.staff st
      join public.services sv on sv.salon_id = st.salon_id
      where st.id = staff_id and sv.id = service_id
        and public.is_salon_owner(st.salon_id)
    )
  );
create policy staff_services_delete on public.staff_services for delete to authenticated
  using (
    exists (
      select 1 from public.staff st
      where st.id = staff_id and public.is_salon_owner(st.salon_id)
    )
  );

-- working_hours: public read; owners write
create policy working_hours_select on public.working_hours for select to anon, authenticated
  using (true);
create policy working_hours_insert on public.working_hours for insert to authenticated
  with check (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  );
create policy working_hours_update on public.working_hours for update to authenticated
  using (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  )
  with check (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  );
create policy working_hours_delete on public.working_hours for delete to authenticated
  using (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  );

-- time_off: members of the salon read; owners and the staff member themself write
create policy time_off_select on public.time_off for select to authenticated
  using (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_member(st.salon_id))
  );
create policy time_off_insert on public.time_off for insert to authenticated
  with check (
    exists (select 1 from public.staff st
            where st.id = staff_id
              and (public.is_salon_owner(st.salon_id) or st.user_id = (select auth.uid())))
  );
create policy time_off_update on public.time_off for update to authenticated
  using (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  )
  with check (
    exists (select 1 from public.staff st
            where st.id = staff_id and public.is_salon_owner(st.salon_id))
  );
create policy time_off_delete on public.time_off for delete to authenticated
  using (
    exists (select 1 from public.staff st
            where st.id = staff_id
              and (public.is_salon_owner(st.salon_id) or st.user_id = (select auth.uid())))
  );
