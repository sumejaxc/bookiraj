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

## CI/CD

`.github/workflows/ci.yml` runs on every push to `develop` or `master` and on pull requests into `master`:
type check, Jest and pgTAP. After a push passes, new migrations are applied to that branch's Supabase project.

| GitHub setting | Kind | Value |
|---|---|---|
| `SUPABASE_ACCESS_TOKEN` | secret | Supabase access token |
| `SUPABASE_DEV_PROJECT_REF` | variable | project for `develop` |
| `SUPABASE_PROD_PROJECT_REF` | variable | project for `master` (unset until production exists) |
