# bookiraj

Salon booking app (Expo + Supabase). Bosnian (default) and English.

## Run

```
npm install
cp .env.example .env      # fill in values printed by `npx supabase start`
npx supabase start        # local Supabase stack (needs Docker)
npx expo start            # open in Expo Go
```

## Test

```
npm test                  # Jest (app code)
npx supabase test db      # pgTAP (database)
```
