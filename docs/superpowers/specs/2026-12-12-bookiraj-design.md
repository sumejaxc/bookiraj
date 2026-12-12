# bookiraj — design

Date: 2026-12-12
Status: draft, awaiting approval

## What it is and why

bookiraj is a mobile app for booking beauty appointments in Bosnia and
Herzegovina. It has two sides in one app:

- **Salons** list their hairdressers, services (price, duration) and working
  hours, and run their day from a shared calendar.
- **Clients** browse salons, look at photos of their work, pick a service, a
  hairdresser (or "anyone") and a free time, and book. No payment — it is a
  reservation only.

It starts with hair salons. Nails, depilation and other beauty services come
later, so nothing should assume "hair" beyond the first release's content.

The goal for salons is to stop taking bookings by phone, Viber and walk-in,
and have clients book in the app instead. The model is the Swedish app
Bokadirekt (marketplace + salon calendar, salons pay a monthly subscription).

Built by two people (the founders, a married couple) with some JavaScript,
React and Supabase (web) experience.

## First milestone: the test salon

The first release is tested with one salon run by a friend, free of charge.
The test succeeds if the salon's clients actually book through the app and
find it useful, and the salon finds it useful. The founders need to see this
in numbers, not only by feel (see "Founders' view").

Only after that do other salons sign up and, eventually, pay.

There is no fixed date: the test starts as soon as the first release is
complete. Everything under "Goals" is in the first release. Build order
(builder's call, stated here so the core is usable early): salon setup,
calendar, client booking, manual bookings and notifications first; then
client profiles, notes, no-shows and blocking; then reviews, favourites and
the founders' view. Both languages from the first screen.

## Goals (first release)

- Clients can find a salon, see its services, prices, hairdressers and
  photos, and book a free time in a few taps.
- Every booking, from the app or entered by hand, shows in one calendar per
  salon, and a time can never be double-booked.
- Salons know their clients: history, notes, no-shows, and can block someone.
- Reminders cut down no-shows.
- The founders can see how the test salon is using it.

## Non-goals (first release)

- Payment, deposits, gift cards.
- Salon subscription billing (comes when other salons are onboarded; see
  "Later").
- SMS verification or SMS messages.
- Marketing tools for salons (campaigns, newsletters).
- A web booking page. Links shared by salons open the store if the app is
  not installed.
- Categories other than hair (the data allows them; the UI does not offer
  them yet).

## Anti-goals (would make it a failure even if it works)

- A salon seeing another salon's clients, notes or bookings.
- A client seeing salon notes about themselves.
- Showing a time as free when it is taken (double bookings).
- Booking taking longer or being more awkward than a Viber message to the
  salon — then salons will not switch.

## Decisions made

### Platform and stack

- **React Native with Expo**, one codebase, published to Google Play and the
  App Store. The founders know React and use Expo Go for testing.
- **One app** for clients and salon staff. After login, the app shows the
  side that fits the account's role. Splitting off a separate salon app is
  possible later but not planned.
- **Supabase directly from the app** (no custom server). Chosen over a .NET
  API in front of Supabase: one system to learn and host, free plan covers
  the test, matches the founders' experience.
  - Rules live in the database: Postgres constraints and row-level security
    (RLS) policies.
  - Work that has to happen outside the database (emails, push
    notifications, scheduled reminders) runs in Supabase Edge Functions,
    triggered by database events or a schedule.
  - Region: EU (Frankfurt) — close to Bosnia and appropriate for personal
    data.
  - Free plan during development; move to the paid Pro plan before real
    salons depend on it (free projects pause after ~7 days of low activity).
- **Languages:** Bosnian and English from the start. All user-facing text in
  translation files, none in code.
- Currency: KM (BAM). Time zone: Europe/Sarajevo.

### Who uses it (roles)

- **Client** — books appointments, leaves reviews, keeps favourites.
- **Salon owner** — signs the salon up and manages it: profile, photos,
  hairdressers, services, prices, durations, working hours, cancellation
  cut-off. Can block clients. Also has everything a hairdresser has.
- **Hairdresser** — has their own login and calendar, sees colleagues'
  calendars, adds manual bookings, marks no-shows, writes client notes,
  marks their own days off.
- **Founder (platform admin)** — sees the founders' view across salons.

One person can be both a client and salon staff (e.g. a hairdresser booking
at another salon).

Details (my calls, not discussed with the founders):

- Any hairdresser can cancel or move any booking in their salon — it is a
  shared calendar, like a reception desk.
- Only the owner edits services, prices, everyone's working hours, the
  salon profile and gallery, and replies to reviews.
- A person can be staff in more than one salon, and an owner can own more
  than one salon. The app shows a salon switcher only when someone belongs
  to more than one.

### Accounts

- Clients must have an account to book. Sign-up: name, email, phone number.
  Email is verified (free). Phone is required but not verified for now; SMS
  verification is added only if fake accounts become a problem.
- Salons sign up themselves in the app; no approval step. The owner creates
  the salon profile and adds hairdressers.
- Both app stores require that users can delete their account from inside
  the app. On deletion (my call): the login and account are removed; each
  salon keeps its own client record (name, phone, history, notes) as if the
  person had been entered by hand; their reviews stay, shown as "former
  user"; the founders' record loses their name.

### Salon client records and app accounts (my call)

- Each salon has its own client records. A record belongs to the salon, not
  to the client.
- A record is linked to an app account when that account books at the
  salon. If a hand-entered record with the same phone number exists, the
  booking joins it, so the salon sees one history.
- The client only ever sees bookings they made in the app (and bookings the
  salon made for them after linking). They never see the salon's record,
  notes, or hand-entered history. Because of that, an unverified phone
  number can't expose anyone's history to someone else.
- Blocking applies to the salon's client record, so it covers the linked
  account.

### Salon profile

- Name, address, city, description, contact phone, opening info.
- A gallery of photos of their work, uploaded by the owner, shown to clients
  browsing.
- Hairdressers: name, photo, which services they do, working hours per
  weekday, days off / time off.
- Services: name, price, duration, and which hairdressers offer it.
- A shareable link to the salon (opens the salon in the app, or the store if
  the app is not installed).

### Client side

- Browse salons (by city), open a salon, see services, hairdressers, photos,
  rating and reviews.
- Book: choose a service → choose a hairdresser or "anyone" → see free times
  → tap one → confirm. Bookings are confirmed instantly; the salon does not
  approve them.
- "Anyone" shows every hairdresser who does that service side by side for a
  day, with their free start times; the client taps the one that suits them.

  ```
  Salon X · Haircut (45 min) · Sat 14 Dec
            Amra   Lejla   Dino
  09:00      ●       ●      –
  09:45      –       ●      ●
  10:30      ●       –      –
  ```
- Free times come from the hairdresser's working hours, minus time off,
  minus existing bookings, and must fit the whole service duration.

### What a booking contains

The founders' working answers, still to be confirmed with the test salon
(see "Questions for the test salon"). Everything here is a salon setting, so
the salon's answers change values, not code.

- **Several services in one visit:** yes (e.g. colouring + haircut). They
  run one after another with the same hairdresser (my call; different
  hairdressers within one visit can come later). With "anyone", only
  hairdressers who do all chosen services are shown. The client sees the
  total price and total time.
- **Price:** one price and one duration per service, the same for every
  hairdresser.
- **Clean-up time:** each service can have minutes after it during which the
  hairdresser can't be booked. Default 0. Not shown to the client.
- **Waiting time:** a service can have a wait in the middle (e.g. colouring:
  30 min work, 30 min while the colour sets, 20 min finishing). During the
  wait the hairdresser can be booked for something else that fits. Default:
  no wait. This means a booking is not one block of time but up to several
  busy stretches; free times and the no-double-booking rule work on the
  busy stretches.
- My bookings: upcoming and past. Cancel in the app up to the salon's
  cut-off (salon setting, e.g. 2 hours before); after that the app says to
  call the salon. "Book again" from a past booking.
- Favourites: heart a salon; favourites show first, with "book again".
- Reviews: only after a visit that happened (not cancelled, not a
  no-show); one per visit; stars plus optional comment; about the salon,
  with the hairdresser's name shown. The salon can reply publicly but cannot
  delete a review.

### Salon side

- Calendar: day/week view, one column per hairdresser, everyone in the
  salon sees all columns.
- Manual booking: for phone, Viber and walk-in clients — name, phone,
  service, hairdresser, time. Blocks the time exactly like an app booking.
  Matched to an existing client by phone number so history builds up.
- Salon can cancel or move any booking; the client is notified and a
  cancelled time becomes free at once.
- After an appointment's time has passed, staff can mark it "didn't show
  up".
- Client profile (per salon): contact, client since, number of visits,
  no-shows, usual services and hairdresser, full visit history, notes.
  ```
  Ana Hodžić · 061 xxx xxx · client since March
  Visits: 12   No-shows: 1   Usually: colouring, haircut (Amra)
  History: 03.12. colouring – Amra · 05.11. haircut – Amra · ...
  Notes:  "Colour 7.1 + 6% oxidant, 35 min" — Amra, 03.12.
  [Block client]
  ```
- Notes are written by any staff member, shown with author and date, and
  visible to everyone in that salon only. Never to the client, never to
  other salons.
- Blocking (owner only): a blocked client cannot book that salon online. It
  does not affect other salons. The client sees a neutral message:
  "Online booking isn't available, please call the salon."

### Notifications

- New booking from a client → email to the salon, push to the hairdresser.
- Day before → push reminder to the client ("Tomorrow 14:00, haircut with
  Amra, Salon X").
- Salon cancels or moves a booking → push to the client.

### Founders' view

A record of everything that happens (booking made, cancelled, moved,
no-show, manual booking, review, sign-up), and a summary per salon:

- bookings made in the app vs entered by hand,
- clients who came back and booked again,
- cancellations and no-shows,
- reviews.

Visible only to the founders. It shows events and counts, not client names,
phone numbers or salon notes (my call: the founders don't need personal data
to judge the test, and this keeps that data inside each salon).

### Later (designed for, not built now)

- Monthly subscription for salons once others are onboarded. Billed outside
  the app (invoice / bank transfer or a local payment provider): in-app
  purchases give Apple/Google a 15–30% cut, and Stripe does not, as far as
  we know, support Bosnian companies.
- Other categories: nails, depilation, etc.
- Possibly SMS verification, a web booking page, a separate salon app.

## Approaches considered

1. **Expo app → Supabase directly (chosen).** Rules in Postgres and RLS,
   Edge Functions for email/push/schedules. One system, free to start,
   close to the founders' experience. Cost: RLS policies are unfamiliar and
   a mistake there leaks private data, so every access rule needs a test.
2. **Expo app → .NET API → Supabase Postgres.** Rules in C#, which the
   founders know. Rejected: two things to build and host, a server bill from
   day one, and re-implementing login and permissions Supabase already
   provides — too much for two people testing with one salon.
3. **Flutter.** Rejected: neither founder knows Dart; they want React
   Native.

Also decided: one app for both sides rather than separate client and salon
apps — one listing, one codebase.

## Questions for the test salon

To confirm with the friend's salon. None of them blocks building: each
answer sets a value in the salon's settings.

1. Can clients book several services in one visit (e.g. colouring +
   haircut)? Should they all be with the same hairdresser?
2. Is a service's price and duration the same no matter which hairdresser
   does it?
3. Do you want a few minutes free after appointments (cleaning, sweeping)?
   For which services, and how long?
4. During colouring, while the colour sets, do you take another client? For
   which services, and how long is the wait?
5. Until when may a client cancel in the app (e.g. 2 hours before, 24 hours
   before)?
6. How far ahead should clients be able to book (2 weeks, a month, more)?
7. How soon before an appointment should booking close (e.g. no bookings
   less than 1 hour ahead)?
8. Do you want the new-booking email, or is the push notification on the
   hairdresser's phone enough? Which email address?
9. What does each hairdresser's week look like, and do hours change often?
10. Who in the salon should be allowed to block a client?

## Left to the builder

- Database schema, RLS policies and how double bookings are prevented
  (an exclusion constraint on hairdresser + time range is the expected
  route).
- Slot step for start times (e.g. every 15 minutes).
- Navigation, screen layout and visual design.
- Email provider for salon emails; push via Expo notifications.
- How hairdressers are invited to join a salon.
- How the founders' view is shown (an admin screen in the app, or views
  read from the Supabase dashboard).
- Test approach, with tests for every access rule as a must.
