# bookiraj Booking Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working iOS/Android app where a salon sets itself up (hairdressers, services, hours, photos), clients find it and book free times, staff see one shared calendar and add manual bookings, and everyone gets the right email/push.

**Architecture:** Expo (React Native, TypeScript, Expo Router) app at the repo root talks directly to Supabase. All booking rules live in Postgres: tables with RLS for reads, `security definer` RPC functions for every booking write, and an exclusion constraint that makes double bookings impossible. Notifications go through an outbox table filled by triggers and drained every minute by a cron-invoked Edge Function.

**Tech Stack:** Expo SDK (latest stable at scaffold time) + Expo Router, TypeScript, @supabase/supabase-js v2, @tanstack/react-query v5, i18next + react-i18next + expo-localization, date-fns v4 + @date-fns/tz, expo-notifications, expo-image-picker, Jest (jest-expo) + @testing-library/react-native; Supabase CLI (local stack in Docker), Postgres + pgTAP (`supabase test db`), btree_gist, pg_cron, pg_net; Edge Functions in Deno (`deno test`); Resend for email; Expo Push API.

**Spec:** `docs/superpowers/specs/2026-12-12-bookiraj-design.md`

**Later plans (not in this one):** Plan 2 — client profiles, notes, no-shows, blocking. Plan 3 — reviews, favourites, founders' view. The web redirect for shared salon links (open store if app missing) needs a domain the founders choose; until then the share link is the app scheme link.

## Global Constraints

- One app for clients and salon staff; the side shown depends on the account's role.
- No custom server: app → Supabase directly. Rules in Postgres constraints, RLS and RPCs; email/push/schedules in Edge Functions.
- Supabase region: EU (Frankfurt).
- Languages: Bosnian (`bs`, default) and English (`en`). No user-facing string in code; all in `src/locales/{bs,en}.json`. Push/email copy lives in the Edge Function's own `messages.ts` in both languages.
- Currency KM, stored as `numeric(8,2)`. Time zone `Europe/Sarajevo` for every displayed or computed local time; store `timestamptz`.
- Clients must be signed in to book. Sign-up collects full name, email, phone; email is verified; phone is not.
- Bookings are confirmed instantly.
- A salon never sees another salon's data; a client never sees salon client records, notes, or hand-entered bookings made before their account was linked.
- Every RLS policy and every RPC permission check has a pgTAP test.
- Implementers load the `supabase:supabase` and `supabase:supabase-postgres-best-practices` skills before any database task.
- Salon defaults: `slot_step_minutes 15`, `min_notice_minutes 60`, `booking_horizon_days 30`, `cancel_cutoff_minutes 120`.
- Error keys raised by RPCs (message text, errcode `P0001`): `slot_taken`, `outside_hours`, `too_soon`, `too_far`, `staff_cannot_do_service`, `not_allowed`, `cancel_too_late`, `owner_has_salon`. The app maps each to `errors.<key>` in the locale files.

## Review Focus

1. **Daylight-saving days** (last Sunday of March/October): slots must be at the right local wall-clock times. Test in Task 6.
2. **Two clients grab the same time**: the second must get `slot_taken` and a friendly message, and the times must refresh. Tests in Task 5 (database), Task 11 (app).
3. **Services that don't fit before closing or across a lunch break**: not offered, and rejected if forced. Tests in Task 6 and Task 7.
4. **Phone typed in different formats** (`061 123 456`, `+387 61 123 456`, `00387…`, `061/123-456`) must match the same salon client. Test in Task 4.
5. **Stale or near-now times**: a slot shown a while ago that is now inside the minimum notice must be refused (`too_soon`). A client cancelling inside the cut-off must get `cancel_too_late`. Tests in Task 7.

---

## File Structure

```
app/                         Expo Router screens
  _layout.tsx                providers (QueryClient, i18n, auth gate)
  (auth)/sign-in.tsx, sign-up.tsx, verify-email.tsx
  (client)/_layout.tsx       tabs: Salons, My bookings, Profile
  (client)/index.tsx         salon list (city filter)
  (client)/salon/[id].tsx    salon page
  (client)/book/[salonId].tsx  booking flow
  (client)/bookings.tsx      my bookings
  (client)/profile.tsx       language, mode switch, delete account
  (salon)/_layout.tsx        tabs: Calendar, Setup, Profile
  (salon)/calendar.tsx
  (salon)/booking/new.tsx    manual booking
  (salon)/booking/[id].tsx   booking details: cancel / move
  (salon)/setup/index.tsx, profile.tsx, services.tsx, staff.tsx, hours.tsx, photos.tsx
  onboarding/create-salon.tsx
src/lib/supabase.ts, database.types.ts (generated), i18n.ts, errors.ts, time.ts
src/api/auth.ts, salons.ts, salonAdmin.ts, booking.ts, calendar.ts, notifications.ts, account.ts
src/features/booking/slotGrid.ts, SlotGrid.tsx
src/features/calendar/layoutDay.ts, DayView.tsx
src/features/mode/useMode.ts
src/locales/bs.json, en.json
supabase/config.toml
supabase/migrations/*.sql    one file per task, timestamp-prefixed
supabase/seed.sql            test helpers + fixture (local only)
supabase/tests/*.test.sql    pgTAP
supabase/functions/send-notifications/{index.ts,messages.ts,messages_test.ts}
supabase/functions/delete-account/index.ts
__tests__/...                Jest tests mirroring src/ and app/
```

---

### Task 1: Project scaffold, i18n, test runners

**Files:**
- Create: Expo project at repo root (`npx create-expo-app@latest . --template default`, TypeScript, Expo Router), `src/lib/i18n.ts`, `src/locales/bs.json`, `src/locales/en.json`, `jest.config.js`, `supabase/` (`supabase init`), `.env.example` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`)
- Modify: `README.md` (how to run: `npx supabase start`, `npx expo start`, `npm test`, `npx supabase test db`), `.gitignore` (`.env`)
- Test: `__tests__/locales.test.ts`, `__tests__/i18n.test.ts`

**Interfaces:**
- Produces: `initI18n(deviceLocale?: string): Promise<void>` and `setLanguage(lang: 'bs' | 'en'): Promise<void>` in `src/lib/i18n.ts`. Language picked from the device; `bs` if the device language is not `en`.

- [ ] **Step 1: Scaffold** — create the Expo app in the repo root (keep existing `docs/`, `.claude/`, `.agents/`), remove template demo screens, install `jest-expo @testing-library/react-native i18next react-i18next expo-localization`, run `npx supabase init`.
- [ ] **Step 2: Write the failing tests**

```ts
// __tests__/locales.test.ts
import bs from '../src/locales/bs.json'; import en from '../src/locales/en.json';
const keys = (o: object, p = ''): string[] => Object.entries(o).flatMap(([k, v]) =>
  typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]);
test('bs and en have the same keys', () => expect(keys(bs).sort()).toEqual(keys(en).sort()));
test('every RPC error key is translated', () => {
  for (const k of ['slot_taken','outside_hours','too_soon','too_far','staff_cannot_do_service',
    'not_allowed','cancel_too_late','owner_has_salon','unknown'])
    expect(keys(bs)).toContain(`errors.${k}`);
});
// __tests__/i18n.test.ts
test('falls back to bs for unknown device language', async () => {
  await initI18n('de'); expect(i18n.language).toBe('bs');
});
test('uses en for English devices', async () => { await initI18n('en-GB'); expect(i18n.language).toBe('en'); });
```

- [ ] **Step 3: Run** `npm test` — Expected: FAIL (modules missing).
- [ ] **Step 4: Implement** `src/lib/i18n.ts` and both locale files with `errors.*` keys (e.g. bs `slot_taken`: "Ovaj termin je upravo zauzet. Izaberite drugi.", en: "This time was just taken. Please pick another.").
- [ ] **Step 5: Run** `npm test` — Expected: PASS. `npx expo start` opens a blank home screen in Expo Go.
- [ ] **Step 6: Commit** `git add -A -- . ':!.agents' ':!.claude' ':!skills-lock.json' && git commit -m "Scaffold Expo app, i18n and Supabase project"`

---

### Task 2: Salon schema, roles, RLS, test fixture

**Files:**
- Create: `supabase/migrations/<ts>_salons.sql`, `supabase/seed.sql`, `supabase/tests/salons.test.sql`
- Modify: `supabase/config.toml` (`[auth.email] enable_confirmations = true`)

**Interfaces:**
- Produces tables (all with RLS on):
  - `profiles(id uuid pk references auth.users on delete cascade, full_name text not null, phone text not null, locale text not null default 'bs' check (locale in ('bs','en')), created_at)` — filled by trigger `handle_new_user` from `raw_user_meta_data` keys `full_name`, `phone`, `locale`.
  - `salons(id uuid pk default gen_random_uuid(), name, address, city, description, phone, notification_email text, category text not null default 'hair', slot_step_minutes int not null default 15, min_notice_minutes int not null default 60, booking_horizon_days int not null default 30, cancel_cutoff_minutes int not null default 120, created_at)`
  - `salon_members(salon_id, user_id references auth.users on delete cascade, role text check (role in ('owner','staff')), primary key (salon_id, user_id))`
  - `staff(id, salon_id, user_id uuid null references auth.users on delete set null, display_name text not null, photo_path text, active bool not null default true)` — a bookable hairdresser.
  - `services(id, salon_id, name text not null, price numeric(8,2) not null, work_minutes int not null check (>0), wait_minutes int not null default 0 check (>=0), finish_minutes int not null default 0 check (>=0), cleanup_minutes int not null default 0 check (>=0), active bool default true, check (wait_minutes > 0 or finish_minutes = 0))`
  - `staff_services(staff_id, service_id, primary key both)`
  - `working_hours(id, staff_id, weekday smallint check (1..7) /* ISO, 1 = Monday */, start_time time, end_time time, check (start_time < end_time))` — several rows per day allowed (lunch break = two rows).
  - `time_off(id, staff_id, period tstzrange not null, note text)`
- Produces functions: `is_salon_member(p_salon uuid) returns bool`, `is_salon_owner(p_salon uuid) returns bool` (stable, security definer, `search_path = ''`); RPC `create_salon(p_name text, p_city text, p_address text, p_phone text) returns uuid` (inserts salon + owner membership for `auth.uid()`).
- RLS: anyone (anon, authenticated) can read `salons`, active `staff`, active `services`, `staff_services`, `working_hours`. Owners insert/update/delete everything of their salon. Staff members can insert/delete `time_off` for their own `staff` row. `profiles`: a user reads/updates only their own row.
- Test helpers in `supabase/seed.sql` (local only, never a migration): `tests.create_user(p_email text, p_name text default 'Test', p_phone text default '061 000 000') returns uuid`, `tests.as_user(p_uid uuid)`, `tests.as_anon()`, `tests.as_postgres()`, and `tests.fixture_salon() returns jsonb` with keys `salon, owner, amra_user, amra, lejla, haircut, colouring, blowdry, fringe`:
  - Salon "Salon Test", Sarajevo, defaults.
  - Services: haircut 45 min, 20.00; colouring work 30 / wait 30 / finish 20, 80.00; blowdry 30 min + cleanup 10, 15.00; fringe 20 min, 5.00.
  - Amra (has login `amra@test.ba`, member role `staff`): all services. Hours Mon–Sat 09:00–17:00 and Sun 10:00–14:00.
  - Lejla (no login): haircut and blowdry. Hours Mon–Sat 09:00–12:00 and 13:00–17:00.

- [ ] **Step 1: Write the failing test** `supabase/tests/salons.test.sql` (pgTAP; `begin; select plan(n); … select * from finish(); rollback;`):
  - `create_salon` as a new user returns an id, and that user is `owner` in `salon_members`.
  - anon `select count(*) from services where salon_id = :salon` = 4.
  - another salon's owner: `update services set price = 1 where salon_id = :salon` affects 0 rows; `insert into staff (salon_id, …)` throws (RLS).
  - Amra (staff, not owner) cannot update `services`, but can insert `time_off` for her own staff row and not for Lejla's.
  - signing up via `tests.create_user` creates a `profiles` row with the given phone.
- [ ] **Step 2: Run** `npx supabase db reset && npx supabase test db` — Expected: FAIL.
- [ ] **Step 3: Implement** the migration (enable `btree_gist` here too, used in Task 5) and `seed.sql`.
- [ ] **Step 4: Run** `npx supabase db reset && npx supabase test db` — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add salon schema, roles and RLS"` (migration, seed, test, config).

---

### Task 3: Hairdresser invites

**Files:**
- Create: `supabase/migrations/<ts>_staff_invites.sql`, `supabase/tests/staff_invites.test.sql`

**Interfaces:**
- Produces: `staff_invites(id, salon_id, staff_id, email text not null, created_at, accepted_at)` (owner-managed, RLS: owners of the salon only). RPC `claim_staff_invites() returns int` links every open invite whose `email` equals the caller's verified auth email (case-insensitive): sets `staff.user_id`, inserts `salon_members(role 'staff')`, sets `accepted_at`, returns the count. The app calls it after every sign-in.

- [ ] **Step 1: Write the failing test** — owner invites `lejla@test.ba` for Lejla. A user signs up as `Lejla@Test.ba` and calls `claim_staff_invites()` = 1. After that, `is_salon_member(salon)` is true for her and Lejla's `staff.user_id` is her id. A second call returns 0. A user with a different email gets 0. A non-owner cannot select from `staff_invites`.
- [ ] **Step 2: Run** `npx supabase test db` — Expected: FAIL.
- [ ] **Step 3: Implement** the migration.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add hairdresser invites"`

---

### Task 4: Phone numbers and salon client records

**Files:**
- Create: `supabase/migrations/<ts>_salon_clients.sql`, `supabase/tests/salon_clients.test.sql`

**Interfaces:**
- Produces: `normalize_phone(p text) returns text` (immutable). Rules:
  - strip everything except digits and a leading `+`;
  - a leading `00` becomes `+`;
  - a single leading `0` becomes `+387`;
  - return null if fewer than 8 digits remain.
- Produces: `salon_clients(id, salon_id, user_id uuid null references auth.users on delete set null, full_name text not null, phone text not null /* normalized */, created_at, unique (salon_id, user_id))`, index on `(salon_id, phone)`. RLS: select/insert/update only for `is_salon_member(salon_id)`; no access for clients.
- Produces (internal, used by Task 7): `private.resolve_salon_client(p_salon uuid, p_user uuid, p_name text, p_phone text) returns uuid`. Order: an existing row for `(salon, user)` → else the oldest row with the same normalized phone and `user_id is null`, then link it to the user → else insert. With `p_user` null (manual booking): an existing row with that phone → else insert.

- [ ] **Step 1: Write the failing test**

```sql
select is(normalize_phone('061 123 456'), '+38761123456');
select is(normalize_phone('+387 61 123 456'), '+38761123456');
select is(normalize_phone('00387 61 123 456'), '+38761123456');
select is(normalize_phone('061/123-456'), '+38761123456');
select is(normalize_phone('+385 91 234 5678'), '+385912345678');
select is(normalize_phone('abc'), null);
```

  Also:
  - `resolve_salon_client` with a manual record for `061 111 222` and then the user Ana with phone `+387 61 111 222` returns the same id, now with `user_id = Ana`.
  - Ana (client) selecting `salon_clients` gets 0 rows.
  - Another salon's owner gets 0 rows.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the migration (`private` schema not exposed by the API; revoke execute from `anon, authenticated`).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add phone normalization and salon client records"`

---

### Task 5: Bookings, busy stretches, no double bookings

**Files:**
- Create: `supabase/migrations/<ts>_bookings.sql`, `supabase/tests/bookings_schema.test.sql`

**Interfaces:**
- Produces: `bookings(id, salon_id, staff_id, salon_client_id, client_user_id uuid null references auth.users on delete set null, source text check (source in ('app','manual')), status text not null default 'confirmed' check (status in ('confirmed','cancelled')), starts_at timestamptz, ends_at timestamptz /* client-facing end */, total_price numeric(8,2), created_by uuid, created_at, cancelled_at, cancelled_by uuid, reminder_queued_at timestamptz)`.
  - `client_user_id` is set only for app bookings, or for manual bookings made after the salon client record was linked to an account.
- Produces: `booking_services(booking_id, position int, service_id, price numeric(8,2), primary key (booking_id, position))`.
- Produces: `booking_busy(id, booking_id references bookings on delete cascade, staff_id, period tstzrange not null, exclude using gist (staff_id with =, period with &&))`. Cancelling deletes a booking's busy rows.
- Produces: `booking_segments(p_service_ids uuid[], p_start timestamptz) returns table(period tstzrange)` (stable). Algorithm:

```
t = start
for each service in order:
  busy [t, t+work); if wait > 0: busy [t+work+wait, t+work+wait+finish)
  t = t + work + wait + finish
extend the last busy stretch by the LAST service's cleanup_minutes
merge stretches that touch; return them in order
client-facing end = t (without cleanup)
```

- Produces: `booking_client_end(p_service_ids uuid[], p_start timestamptz) returns timestamptz`.
- RLS on `bookings`, `booking_services`: select if `is_salon_member(salon_id)` or `client_user_id = auth.uid()`. `booking_busy`: select for salon members. No insert/update/delete policies; writes happen only through Task 7 RPCs.

- [ ] **Step 1: Write the failing test** (fixture; Monday `2027-03-01`, `+01`):
  - `booking_segments([colouring, haircut], '2027-03-01 09:00+01')` = `[09:00,09:30)`, `[10:00,11:05)`.
  - `booking_segments([blowdry], 09:00)` = `[09:00,09:40)`, and `booking_client_end` = `09:30`.
  - As postgres:
    - Insert a colouring booking for Amra at 10:00 with its busy rows.
    - A busy row for Amra `[10:30,10:50)` (fringe, during the wait) succeeds.
    - A busy row `[10:30,11:15)` throws `23P01`.
    - A busy row for Lejla `[10:00,10:45)` succeeds.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the migration.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add bookings with busy stretches and overlap constraint"`

---

### Task 6: Free times

**Files:**
- Create: `supabase/migrations/<ts>_availability.sql`, `supabase/tests/availability.test.sql`

**Interfaces:**
- Consumes: `booking_segments`, `working_hours`, `time_off`, `booking_busy`, salon settings.
- Produces: RPC `get_available_slots(p_salon_id uuid, p_service_ids uuid[], p_date date, p_staff_id uuid default null, p_now timestamptz default now()) returns table(staff_id uuid, starts_at timestamptz)`, granted to `anon, authenticated`.
  - Only active staff who do every service in the list.
  - Candidate starts every `slot_step_minutes` from each working-hours interval start, built as local `Europe/Sarajevo` wall-clock times on `p_date` (ISO weekday).
  - Keep a start only if all of these hold:
    - all its busy stretches (cleanup included) lie inside that one interval;
    - none overlaps `time_off` or `booking_busy` for that staff;
    - `starts_at >= p_now + min_notice`;
    - `p_date <= (p_now at time zone 'Europe/Sarajevo')::date + booking_horizon_days`.
  - Ordered by `starts_at, staff_id`.
- Produces (internal, reused by Task 7): `private.slot_problem(p_salon uuid, p_staff uuid, p_service_ids uuid[], p_start timestamptz, p_now timestamptz, p_check_rules bool) returns text`. It returns null if bookable, or one of `staff_cannot_do_service | outside_hours | too_soon | too_far | slot_taken`. With `p_check_rules = false` it checks only the service and overlap (`staff_cannot_do_service`, `slot_taken`); used for manual bookings and moves.

- [ ] **Step 1: Write the failing test** (`p_now = '2027-02-28 12:00Z'` unless stated):
  - **Lejla's day:** haircut on 2027-03-01 has 24 starts; `11:30+01` is absent and `13:00+01` is present.
  - **Amra's day:** haircut has 30 starts, from `09:00+01` to `16:15+01`.
  - **Clean-up must fit:** the latest blowdry start for Amra is `16:15+01`.
  - **Several services:** the latest `[colouring, haircut]` start for Amra is `14:45+01`. Lejla is absent, because she doesn't do colouring.
  - **Minimum notice:** with `p_now = '2027-03-01 08:30Z'`, Amra's first haircut start is `10:30+01`.
  - **Horizon:** with `p_now = '2027-03-01 06:00Z'`, `p_date = '2027-04-01'` returns 0 rows.
  - **Daylight saving:** with `p_now = '2027-03-20 12:00Z'`, Amra's first haircut start on Sunday `2027-03-28` is `'2027-03-28 08:00Z'`, i.e. 10:00 local after the switch.
  - **Time off:** with Amra off `[13:00+01,15:00+01)`, `12:15+01` is present, `12:30+01` is absent, `15:00+01` is present.
  - **Waiting time:** with Amra's colouring at 10:00, fringe at `10:30+01` is present and haircut at `10:30+01` is absent.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** with `generate_series` over each interval; build local times as `(p_date + start_time) at time zone 'Europe/Sarajevo'`.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add free-time calculation"`

---

### Task 7: Booking actions

**Files:**
- Create: `supabase/migrations/<ts>_booking_rpcs.sql`, `supabase/tests/booking_rpcs.test.sql`
- Modify: `supabase/seed.sql` (add `tests.next_monday() returns date`: the Monday 7–13 days from `current_date`)

**Interfaces:**
- Consumes: `private.slot_problem`, `private.resolve_salon_client`, `booking_segments`, `booking_client_end`.
- Produces RPCs (security definer, `search_path = ''`, granted to `authenticated`). Each raises the error key on failure, and turns `23P01` into `slot_taken`:
  - `create_booking(p_salon_id uuid, p_staff_id uuid, p_service_ids uuid[], p_starts_at timestamptz) returns uuid`
    - Any signed-in user, with all rules checked against `now()`.
    - The client's name and phone come from `profiles`.
    - Sets `source 'app'` and `client_user_id = auth.uid()`.
  - `create_manual_booking(p_salon_id, p_staff_id, p_service_ids, p_starts_at, p_client_name text, p_client_phone text) returns uuid`
    - Salon members only (`not_allowed` otherwise).
    - Checks only the service and overlap: staff may book outside hours, inside the notice period, or beyond the horizon.
    - Sets `source 'manual'`, and `client_user_id` = the linked user of the resolved salon client (or null).
  - `cancel_booking(p_booking_id uuid) returns void`
    - Salon members: any time.
    - The client (`client_user_id = auth.uid()`): only while `now() <= starts_at - cancel_cutoff_minutes`, else `cancel_too_late`.
    - Sets status, `cancelled_at` and `cancelled_by`, and deletes the booking's busy rows.
  - `move_booking(p_booking_id uuid, p_staff_id uuid, p_starts_at timestamptz) returns void`
    - Salon members only.
    - Same services; checks only the service and overlap.
    - Replaces the busy rows and `starts_at`/`ends_at`.
- Prices are copied into `booking_services.price`, and `total_price` is their sum.

- [ ] **Step 1: Write the failing test** (dates from `tests.next_monday()`):
  - Ana books a haircut with Amra at 10:00. The booking exists, `source = 'app'`, total 20.00.
  - Ben books the same staff and time and gets `throws_ok(…, 'slot_taken')`.
  - Ana books colouring + haircut, total 100.00.
  - Ana books a haircut at 16:30 and gets `outside_hours`.
  - Ana books a fringe with Lejla and gets `staff_cannot_do_service`.
  - A booking starting at `now() + 30 min` gets `too_soon`. One `current_date + 40` days ahead gets `too_far`.
  - Ana books at a stale time that is now inside the notice period and gets `too_soon`.
  - **Manual history stays hidden:**
    - Amra creates a manual booking for "Ana H." with phone `061 111 222` before Ana's account exists.
    - Ana (profile phone `+387 61 111 222`) then books in the app.
    - The salon has one `salon_clients` row for that phone, linked to Ana.
    - As Ana, `select count(*) from bookings` = 1.
    - Amra then creates another manual booking for `061 111 222`. As Ana, the count is 2.
  - Amra books outside hours manually: succeeds.
  - Ben calls `create_manual_booking` and gets `not_allowed`.
  - **Cancelling:**
    - Ana cancels her 10:00 booking: status `cancelled`, and Ben can now book 10:00.
    - As postgres, insert a booking for Ana starting at `now() + 1 hour`. Ana cancelling it gets `cancel_too_late`. Amra cancelling it succeeds.
  - **Moving:**
    - Amra moves a booking to Lejla at 13:00: succeeds.
    - Moving it onto an existing booking gets `slot_taken`.
    - Ana calling `move_booking` gets `not_allowed`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the migration.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add booking, manual booking, cancel and move"`

---

### Task 8: App sign-up, sign-in and modes

**Files:**
- Create: `src/lib/supabase.ts`, `src/lib/database.types.ts` (`npx supabase gen types typescript --local`), `src/lib/errors.ts`, `src/api/auth.ts`, `src/features/mode/useMode.ts`, `app/_layout.tsx`, `app/(auth)/sign-in.tsx`, `app/(auth)/sign-up.tsx`, `app/(auth)/verify-email.tsx`, `app/(client)/_layout.tsx`, `app/(client)/profile.tsx`, `app/(salon)/_layout.tsx`
- Test: `__tests__/errors.test.ts`, `__tests__/sign-up.test.tsx`, `__tests__/useMode.test.ts`

**Interfaces:**
- Produces:
  - `supabase: SupabaseClient<Database>` (session stored with `expo-secure-store` / AsyncStorage per the Supabase Expo guide).
  - `rpcErrorKey(e: unknown): ErrorKey` in `errors.ts`. It returns the key if `e.message` is one of the Global Constraints keys, else `'unknown'`.
  - `signUp(input: { fullName: string; email: string; phone: string; password: string; locale: 'bs'|'en' }): Promise<void>`, which passes `full_name`, `phone`, `locale` as user metadata.
  - `signIn(email, password)`, which calls `claim_staff_invites` after success.
  - `signOut()`.
  - `useMode(): { mode: 'client'|'salon'; canUseSalon: boolean; salonId: string | null; setMode(m): void; salons: {id: string; name: string}[] }`.
    - `canUseSalon` is true if the user has any `salon_members` row.
    - Salon members default to `salon` mode.
    - The salon switcher shows only when there is more than one salon.
- Behaviour:
  - Not signed in → the client side is still browsable. Booking asks the user to sign in.
  - Unverified email → `verify-email` screen.
  - Profile screen: language switch (updates `profiles.locale` and calls `setLanguage`), "Switch to salon / client" when `canUseSalon`, "Register your salon" (→ `onboarding/create-salon`), sign out.

- [ ] **Step 1: Write the failing tests**
  - `rpcErrorKey({message:'slot_taken'})` is `'slot_taken'`; `rpcErrorKey(new Error('boom'))` is `'unknown'`.
  - Sign-up screen: submitting without a phone shows `t('auth.phoneRequired')` and doesn't call `signUp`. A full form calls `signUp` with exactly the typed values (mock `src/api/auth`).
  - `useMode` with one membership gives `{ canUseSalon: true, mode: 'salon' }`; with none, `{ canUseSalon: false, mode: 'client' }` (mock supabase).
- [ ] **Step 2: Run** `npm test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — Expected: PASS. Manual check on a phone: sign up, verify the email from the local Inbucket (`http://localhost:54324`), sign in.
- [ ] **Step 5: Commit** `git commit -m "Add sign-up, sign-in and client/salon modes"`

---

### Task 9: Salon onboarding and setup

**Files:**
- Create: `supabase/migrations/<ts>_photos.sql`, `supabase/tests/photos.test.sql`, `src/api/salonAdmin.ts`, `app/onboarding/create-salon.tsx`, `app/(salon)/setup/{index,profile,services,staff,hours,photos}.tsx`
- Test: `__tests__/salonAdmin.test.ts`, `__tests__/services-form.test.tsx`

**Interfaces:**
- Produces (database):
  - `salon_photos(id, salon_id, path text, position int, created_at)`. Readable by everyone; written by owners.
  - Public storage bucket `salon-photos`, with object paths `{salon_id}/gallery/{uuid}.jpg` and `{salon_id}/staff/{uuid}.jpg`. Insert/delete are allowed only if `is_salon_owner(((storage.foldername(name))[1])::uuid)`.
- Produces (app) in `salonAdmin.ts`:
  - `createSalon(input: {name; city; address; phone}): Promise<string>`
  - `updateSalon(id, patch)`
  - `saveService(input: ServiceInput): Promise<string>`, where `ServiceInput = { id?; salonId; name; price: number; workMinutes; waitMinutes; finishMinutes; cleanupMinutes; staffIds: string[] }`. It upserts the service and replaces its `staff_services`.
  - `saveStaff(input: {id?; salonId; displayName; photoUri?; inviteEmail?})`
  - `saveWorkingHours(staffId, rows: {weekday: number; start: 'HH:mm'; end: 'HH:mm'}[])`, which replaces all rows for that staff.
  - `addTimeOff(staffId, from: Date, to: Date, note?)`
  - `addPhoto(salonId, uri)`, `removePhoto(photoId)`
- Screens:
  - **Services form:** "waiting time" and "finishing" fields stay hidden behind a "Has waiting time (e.g. colour setting)" switch. Clean-up time is labelled as not shown to clients.
  - **Hours:** per weekday, one or more from–to rows.
  - **Staff:** name, photo, optional invite email, and which services they do.
  - **Salon profile:** name, address, city, description, phone, notification email, cancellation cut-off (hours).
  - Hairdressers see Setup only for their own time off.
  - **Share:** a share button on the salon setup screen shares `bookiraj://salon/{id}` via `Share.share`.

- [ ] **Step 1: Write the failing tests**
  - pgTAP: the owner can upload to `{salon}/gallery/x.jpg`. Another salon's owner gets an RLS error on that path.
  - Jest: `saveService` with `waitMinutes: 0, finishMinutes: 10` is rejected client-side with `t('setup.finishNeedsWait')` (it mirrors the DB check).
  - Jest: with the wait switch off, the services form submits `waitMinutes: 0, finishMinutes: 0` and the total shown is `workMinutes`.
- [ ] **Step 2: Run** `npx supabase test db && npm test` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS. Manual check: create a salon and add 2 hairdressers, 3 services, hours and 2 photos.
- [ ] **Step 5: Commit** `git commit -m "Add salon onboarding and setup screens"`

---

### Task 10: Client browsing

**Files:**
- Create: `src/api/salons.ts`, `app/(client)/index.tsx`, `app/(client)/salon/[id].tsx`
- Test: `__tests__/salon-list.test.tsx`

**Interfaces:**
- Produces:
  - `listCities(): Promise<string[]>`
  - `listSalons(city?: string): Promise<SalonSummary[]>`, where `SalonSummary = {id; name; city; address; coverPhotoUrl: string | null}`
  - `getSalon(id): Promise<SalonDetail>`, where `SalonDetail = SalonSummary & {description; phone; photos: string[]; staff: {id; name; photoUrl; serviceIds: string[]}[]; services: {id; name; price: number; minutes: number /* work+wait+finish */}[]}`
- Salon page: photo gallery, services with price in KM and duration, hairdressers, and a "Book" button per service (→ booking flow with that service preselected).
- Deep link `bookiraj://salon/{id}` opens this page.

- [ ] **Step 1: Write the failing test** — with mocked `listSalons`, the list shows salon names. Picking city "Tuzla" calls `listSalons('Tuzla')`. An empty result shows `t('salons.empty')`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add salon list and salon page"`

---

### Task 11: Booking flow and My bookings

**Files:**
- Create: `src/api/booking.ts`, `src/lib/time.ts`, `src/features/booking/slotGrid.ts`, `src/features/booking/SlotGrid.tsx`, `app/(client)/book/[salonId].tsx`, `app/(client)/bookings.tsx`
- Test: `__tests__/slotGrid.test.ts`, `__tests__/book-flow.test.tsx`

**Interfaces:**
- Produces in `booking.ts`:
  - `getAvailableSlots(a: {salonId; serviceIds: string[]; date: string /* YYYY-MM-DD */; staffId?: string}): Promise<Slot[]>`, where `Slot = {staffId: string; startsAt: string}`
  - `createBooking(a: {salonId; staffId; serviceIds; startsAt}): Promise<string>`
  - `cancelBooking(id): Promise<void>`
  - `myBookings(): Promise<MyBooking[]>`, where `MyBooking = {id; salonId; salonName; staffName; services: string[]; startsAt; status: 'confirmed'|'cancelled'; canCancel: boolean}`. `canCancel` is computed with the salon's `cancel_cutoff_minutes`.
- Produces in `time.ts`: `localTime(iso: string): 'HH:mm'`, `localDate(iso): 'YYYY-MM-DD'`, both in `Europe/Sarajevo`.
- Produces in `slotGrid.ts`: `toSlotRows(slots: Slot[], staffIds: string[]): SlotRow[]`, where `SlotRow = {time: string; startsAt: string; free: Record<string, boolean>}`, sorted by time.
- Flow steps:
  1. **Services:** one or more; the running total of price and time is shown.
  2. **Hairdresser:** only those who do all chosen services, or "Anyone".
  3. **Day:** a horizontal strip of the next `booking_horizon_days` days.
  4. **Time:** one column for a single hairdresser, or the side-by-side grid for "Anyone".
  5. **Confirm:** salon, hairdresser, services, date and time, total.
- If the client isn't signed in at Confirm → sign in, then return to Confirm.
- On `slot_taken`: show `t('errors.slot_taken')`, refetch the slots, and return to the Time step.
- My bookings: upcoming and past. "Cancel" is shown only when `canCancel`; otherwise `t('bookings.callSalon')` with the salon phone. Past bookings have "Book again", which opens the flow with the same salon, services and hairdresser.

- [ ] **Step 1: Write the failing tests**
  - `toSlotRows([{staffId:'a',startsAt:'2027-03-01T08:00:00Z'},{staffId:'b',startsAt:'2027-03-01T08:00:00Z'},{staffId:'b',startsAt:'2027-03-01T08:45:00Z'}], ['a','b'])` equals `[{time:'09:00', …, free:{a:true,b:true}}, {time:'09:45', …, free:{a:false,b:true}}]`.
  - `localTime('2027-03-28T08:00:00Z')` is `'10:00'` (daylight-saving day).
  - Book flow with mocked API:
    - `createBooking` rejecting with `{message:'slot_taken'}` shows the translated message, calls `getAvailableSlots` again, and shows the Time step.
    - A success shows the confirmation with the total `100,00 KM` for colouring + haircut.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS. Manual check: book on one phone, and see the time disappear on a second phone.
- [ ] **Step 5: Commit** `git commit -m "Add booking flow and my bookings"`

---

### Task 12: Salon calendar and manual bookings

**Files:**
- Create: `src/api/calendar.ts`, `src/features/calendar/layoutDay.ts`, `src/features/calendar/DayView.tsx`, `app/(salon)/calendar.tsx`, `app/(salon)/booking/new.tsx`, `app/(salon)/booking/[id].tsx`
- Test: `__tests__/layoutDay.test.ts`, `__tests__/manual-booking.test.tsx`

**Interfaces:**
- Produces in `calendar.ts`:
  - `dayBookings(salonId, date: string): Promise<CalendarBooking[]>`, where `CalendarBooking = {id; staffId; clientName; clientPhone; services: string[]; startsAt; endsAt; busy: {start: string; end: string}[]; source: 'app'|'manual'; status}`. The client name and phone come from `salon_clients`, which members can read.
  - `createManualBooking(a: {salonId; staffId; serviceIds; startsAt; clientName; clientPhone}): Promise<string>`
  - `moveBooking(id, staffId, startsAt)`
  - `cancelBooking` is reused from Task 11.
- Produces: `layoutDay(bookings: CalendarBooking[], staffIds: string[], dayStart: 'HH:mm', dayEnd: 'HH:mm', pxPerMinute: number): {staffId: string; blocks: {bookingId: string; top: number; height: number; kind: 'busy'|'wait'}[]}[]`. Waiting time is drawn as a lighter `wait` block, so staff can see the hairdresser is free for something short.
- Calendar:
  - Day view with one column per active hairdresser, swipe or arrows for the date, and a week strip. All staff see all columns.
  - Tap an empty place → manual booking prefilled with that hairdresser and time.
  - Tap a booking → details with Cancel and Move. Move uses the same free-time grid with `p_check_rules` off; it shows times outside hours too.
  - Refreshes on focus and every 60 s.
- Manual booking form: client name, phone, services, hairdresser, time.

- [ ] **Step 1: Write the failing tests**
  - `layoutDay` for one colouring booking at 10:00 with Amra, `dayStart '09:00'`, `pxPerMinute 1`, gives blocks `{top:60,height:30,kind:'busy'}`, `{top:90,height:30,kind:'wait'}`, `{top:120,height:20,kind:'busy'}`.
  - Cancelled bookings produce no blocks.
  - Manual booking form: an empty phone shows `t('booking.phoneRequired')`. `slot_taken` from the API shows the translated message.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add salon calendar and manual bookings"`

---

### Task 13: Notifications

**Files:**
- Create: `supabase/migrations/<ts>_notifications.sql`, `supabase/tests/notifications.test.sql`, `supabase/functions/send-notifications/index.ts`, `supabase/functions/send-notifications/messages.ts`, `supabase/functions/send-notifications/messages_test.ts`, `src/api/notifications.ts`, `eas.json`
- Modify: `app/_layout.tsx` (register the push token after sign-in)

**Interfaces:**
- Produces (database):
  - `push_tokens(user_id references auth.users on delete cascade, token text, platform text, primary key (user_id, token))`. A user manages only their own rows.
  - `notification_outbox(id bigserial, kind text check (kind in ('new_booking','cancelled_by_salon','moved','reminder')), booking_id, created_at, sent_at, attempts int default 0, last_error text)`. No client access.
  - Triggers on `bookings`:
    - insert with `source 'app'` → `new_booking`;
    - status → `cancelled` where `cancelled_by` is a salon member → `cancelled_by_salon`;
    - `starts_at` or `staff_id` changed → `moved`.
  - `enqueue_reminders(p_now timestamptz default now()) returns int`. It queues `reminder` for confirmed bookings with `client_user_id` not null, `reminder_queued_at` null and `starts_at` in `(p_now + 23h, p_now + 24h]`, and sets `reminder_queued_at`.
  - pg_cron job every minute: `select enqueue_reminders()`, then `net.http_post` to the `send-notifications` function with the service-role key from Vault.
- Produces (Edge Function `send-notifications`):
  - It takes up to 100 unsent rows with `attempts < 5` and builds messages.
  - **Push** goes through `https://exp.host/--/api/v2/push/send` to:
    - the hairdresser's user, for `new_booking`;
    - the client, for the rest.
  - **Email** goes through Resend to `salons.notification_email`, for `new_booking` only. Without `RESEND_API_KEY`, it logs the email instead.
  - Sets `sent_at`, or increments `attempts` and records `last_error`.
- `messages.ts`: `buildMessage(kind, locale: 'bs'|'en', d: {salon: string; staff: string; client: string; services: string[]; startsAt: string}): {title: string; body: string}`. The locale is the recipient's `profiles.locale`; for email, the salon owner's.
- App: `registerPushToken(): Promise<void>` asks for permission and upserts the Expo push token. Push needs a development build (`eas build --profile development`), not Expo Go.

- [ ] **Step 1: Write the failing tests**
  - pgTAP:
    - An app booking queues one `new_booking`; a manual booking queues none.
    - Amra cancelling queues `cancelled_by_salon`; Ana cancelling queues nothing.
    - A move queues `moved`.
    - `enqueue_reminders('2027-02-28 08:30Z')` queues one reminder for a booking at `2027-03-01 09:00+01`. Calling it again queues 0.
    - Ana cannot select `notification_outbox`.
  - Deno (`messages_test.ts`):

```ts
const d = { salon: 'Salon X', staff: 'Amra', client: 'Ana', services: ['Šišanje'], startsAt: '2027-03-01T13:00:00Z' };
assertEquals(buildMessage('reminder', 'en', d), { title: 'Reminder: tomorrow at 14:00', body: 'Šišanje with Amra, Salon X' });
assertEquals(buildMessage('reminder', 'bs', d), { title: 'Podsjetnik: sutra u 14:00', body: 'Šišanje – Amra, Salon X' });
assertEquals(buildMessage('new_booking', 'bs', d), { title: 'Nova rezervacija: Ana, 01.03. 14:00', body: 'Šišanje – Amra' });
assertEquals(buildMessage('cancelled_by_salon', 'en', d), { title: 'Your appointment was cancelled', body: 'Salon X, 01.03. 14:00 – Šišanje' });
assertEquals(buildMessage('moved', 'bs', d), { title: 'Vaš termin je pomjeren', body: 'Salon X: novi termin 01.03. 14:00, Amra' });
```

- [ ] **Step 2: Run** `npx supabase test db && deno test supabase/functions/send-notifications` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS. Manual check on development builds: book on phone A, and the hairdresser's phone B gets a push within ~1 minute.
- [ ] **Step 5: Commit** `git commit -m "Add booking notifications and reminders"`

---

### Task 14: Delete account

**Files:**
- Create: `supabase/functions/delete-account/index.ts`, `supabase/migrations/<ts>_delete_account.sql`, `supabase/tests/delete_account.test.sql`, `src/api/account.ts`
- Modify: `app/(client)/profile.tsx`
- Test: `__tests__/delete-account.test.tsx`

**Interfaces:**
- Produces: `can_delete_account() returns text` (null if allowed, else `owner_has_salon`).
- Edge Function `delete-account`: verifies the caller's JWT, calls `can_delete_account` as that user, then `auth.admin.deleteUser(uid)`. The foreign keys from earlier tasks keep each salon's `salon_clients` row and bookings (`user_id` / `client_user_id` set null) and remove `profiles`, `salon_members`, `push_tokens`.
- App: `deleteAccount(): Promise<void>`. The profile screen asks for confirmation with an on-screen confirm step (not a system dialog), then signs out.

- [ ] **Step 1: Write the failing tests**
  - pgTAP:
    - After deleting Ana's auth user as postgres, the salon still has her `salon_clients` row with `user_id` null, and her bookings remain with `client_user_id` null.
    - `can_delete_account()` as the owner is `owner_has_salon`; as Ana it is null.
  - Jest: the delete button needs the confirm step before `deleteAccount` is called. `owner_has_salon` shows `t('errors.owner_has_salon')`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "Add in-app account deletion"`

---

## Setup the founders do once (not code)

- Create the Supabase project in region EU (Frankfurt), link it (`npx supabase link`), and push migrations (`npx supabase db push`). Before the test salon goes live, move to the Pro plan.
- Create a Resend account and verify a sending domain, then set the `RESEND_API_KEY` secret.
- Create an Expo account for EAS builds.
- Fill in the salon settings from the "Questions for the test salon" in the spec.
