-- Why a hairdresser is off, so the calendar can say so.
alter table public.time_off
  add column reason text not null default 'other' check (reason in ('vacation', 'sick', 'break', 'other'));
