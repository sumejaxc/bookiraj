-- Phone normalization and per-salon client records.

create or replace function public.normalize_phone(p text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text;
  v_digits text;
begin
  if p is null then
    return null;
  end if;
  v := regexp_replace(p, '[^0-9+]', '', 'g');
  -- keep a plus only when it is the first character
  if left(v, 1) = '+' then
    v := '+' || replace(substr(v, 2), '+', '');
  else
    v := replace(v, '+', '');
  end if;
  if left(v, 2) = '00' then
    v := '+' || substr(v, 3);
  elsif left(v, 1) = '0' then
    v := '+387' || substr(v, 2);
  end if;
  v_digits := regexp_replace(v, '[^0-9]', '', 'g');
  if length(v_digits) < 8 then
    return null;
  end if;
  return v;
end;
$$;

create table public.salon_clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  user_id uuid references auth.users on delete set null,
  full_name text not null,
  phone text not null check (phone = public.normalize_phone(phone)),
  created_at timestamptz not null default now(),
  unique (salon_id, user_id)
);
create index salon_clients_salon_phone_idx on public.salon_clients (salon_id, phone);

alter table public.salon_clients enable row level security;
revoke all on public.salon_clients from anon;
revoke delete, update on public.salon_clients from authenticated;
-- user_id and salon_id are only set through private.resolve_salon_client
grant update (full_name, phone) on public.salon_clients to authenticated;

create policy salon_clients_select on public.salon_clients for select to authenticated
  using ((select public.is_salon_member(salon_id)));
create policy salon_clients_insert on public.salon_clients for insert to authenticated
  with check ((select public.is_salon_member(salon_id)));
create policy salon_clients_update on public.salon_clients for update to authenticated
  using ((select public.is_salon_member(salon_id)))
  with check ((select public.is_salon_member(salon_id)));

-- Not exposed by the API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.resolve_salon_client(
  p_salon uuid, p_user uuid, p_name text, p_phone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text := public.normalize_phone(p_phone);
  v_id uuid;
begin
  if p_user is not null then
    select id into v_id from public.salon_clients
     where salon_id = p_salon and user_id = p_user;
    if found then
      return v_id;
    end if;
    select id into v_id from public.salon_clients
     where salon_id = p_salon and phone = v_phone and user_id is null
     order by created_at, id
     limit 1
     for update;
    if found then
      update public.salon_clients set user_id = p_user where id = v_id;
      return v_id;
    end if;
    insert into public.salon_clients (salon_id, user_id, full_name, phone)
    values (p_salon, p_user, p_name, v_phone)
    returning id into v_id;
    return v_id;
  end if;

  select id into v_id from public.salon_clients
   where salon_id = p_salon and phone = v_phone
   order by created_at, id
   limit 1;
  if found then
    return v_id;
  end if;
  insert into public.salon_clients (salon_id, full_name, phone)
  values (p_salon, p_name, v_phone)
  returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function private.resolve_salon_client(uuid, uuid, text, text)
  from public, anon, authenticated;
