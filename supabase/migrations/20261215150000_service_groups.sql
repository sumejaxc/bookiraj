-- Services can sit in a named group ("Šišanje", "Nokti") and be marked as featured, which
-- puts them first on the salon's page. Both are optional, so every existing service works as before.

alter table public.services
  add column category text check (category is null or char_length(category) between 1 and 40),
  add column featured boolean not null default false;
