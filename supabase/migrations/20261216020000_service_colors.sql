-- The colour a service has on the salon's calendar (a hex like '#d9577f').
-- Left empty, the app picks one from the service's name.
alter table public.services add column color text check (color ~ '^#[0-9a-f]{6}$');
