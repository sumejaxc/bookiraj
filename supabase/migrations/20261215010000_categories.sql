-- What a salon offers, and what a client is interested in.
alter table public.salons
  add column categories text[] not null default '{hair}'
  check (cardinality(categories) > 0 and categories <@
    array['hair','barber','nails','makeup','brows','depilation','massage','face']);

-- Null: not asked yet. Empty: skipped.
alter table public.profiles
  add column interests text[]
  check (interests <@ array['hair','barber','nails','makeup','brows','depilation','massage','face']);
