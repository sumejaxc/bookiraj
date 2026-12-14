-- Where a salon is, for the map. Both set or both empty.
alter table public.salons
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add constraint salons_location_pair check ((latitude is null) = (longitude is null));
