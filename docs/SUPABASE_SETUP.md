# Supabase setup

For the machine-local Docker stack, follow [SUPABASE_LOCAL.md](SUPABASE_LOCAL.md). The steps below describe connecting to a hosted Supabase project.

## Create the project

1. Create a Supabase project and keep its database password in your password manager.
2. In the project SQL editor, run `supabase/migrations/202612160001_initial_schema.sql` or apply it with the Supabase CLI.
3. In Authentication settings, enable email/password sign-in and email confirmation. Set the site URL to your trusted app origin and add `<site-origin>/auth/callback` to the allowed redirect URLs.
4. Copy `.env.example` to `.env.local` and set:
   - `NEXT_PUBLIC_SUPABASE_URL` to the project URL.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the publishable/anon key.
   - `NEXT_PUBLIC_SITE_URL` to the exact trusted app origin, without a trailing slash.
5. Install packages and run the application with `npm install` and `npm run dev`.

The publishable/anon key is designed for client use and is constrained by authentication and RLS. Do not add the Supabase service-role key to this app. The server and browser use the same public key with the signed-in user's session; database RLS is the ownership boundary.

## Schema and access boundaries

The migration creates user-owned profiles, accounts, goals, transactions, budgets, chat records, and recaps, plus shared read-only default categories. It enables RLS on every table. User rows require `auth.uid() = user_id`; profile writes are limited to the user's own profile. A history trigger preserves old transaction snapshots on edits and deletes. Category ownership is validated in a trigger as well as through RLS.

Run database changes only through reviewed migrations. Before enabling production traffic, verify signup, email confirmation, sign-in, sign-out, and cross-user access denial against a non-production Supabase project.

## Credential handling

`.env.local` is ignored by Git. Do not paste credentials into source, SQL migrations, issue descriptions, or logs. If a secret is exposed, rotate it in Supabase immediately. Only the public URL, public anon key, and canonical app origin belong in the current environment file.
