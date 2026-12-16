# Run Frugalite with local Supabase

This workspace now includes the Supabase CLI, local Supabase configuration, and the Frugalite database migrations. The local stack uses Docker and keeps its database on this computer. It does not need a Supabase cloud account or project link.

## 1. Start Docker Desktop

Install Docker Desktop for Windows from the [official Docker documentation](https://docs.docker.com/desktop/setup/install/windows-install/) if it is not installed. Start Docker Desktop and wait until its engine reports that it is running. In a PowerShell terminal, confirm the engine is reachable:

```powershell
docker info --format '{{.ServerVersion}}'
```

If this reports that it cannot connect to the Docker API, start Docker Desktop and wait for its engine to become ready before continuing.

## 2. Install project dependencies

From the Frugalite workspace root:

```powershell
npm install
```

The Supabase CLI is pinned in `package.json` and `package-lock.json`. Its local runtime state is kept in the ignored `.supabase-home/` directory so the CLI does not need to write into your Windows profile.

## 3. Start the Supabase services

Run these commands in the same PowerShell terminal:

```powershell
$env:SUPABASE_HOME = "$PWD\.supabase-home"
npx supabase --version
npx supabase start
```

The repository already has `supabase/config.jsonc`, so do not run `supabase init` again. On the first start, Docker downloads the local database, Auth, API, Studio, and email testing images. This can take several minutes and needs a few gigabytes of free disk space. Local analytics collection is disabled because the app does not need the separate Supabase logs pipeline.

If the Supabase CLI or Docker reports profile permission errors on this Windows PC, use workspace-local state paths in that terminal:

```powershell
$env:SUPABASE_HOME = "$PWD\.supabase-home"
$env:DOCKER_CONFIG = "$PWD\.docker-config"
```

Both directories are ignored by Git. Keep Docker Desktop running while you use the local app.

The local database applies the checked-in migrations in `supabase/migrations/`. The local config has email confirmation disabled to make development sign-up immediate; it contains no sample user or finance records. Studio is available at <http://127.0.0.1:54323> and the local email inbox is at <http://127.0.0.1:54324>.

To re-apply every migration from a clean local database, you can run:

```powershell
npx supabase db reset
```

`db reset` deletes and recreates the **local** database, so it removes local test accounts and transactions. Do not add `--linked` or `--remote` for this local setup.

## 4. Add the local app credentials

In a second terminal at the workspace root, copy the example once:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` in VS Code and set these values from the local URL and API keys printed by `npx supabase start` or `npx supabase status`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<the local anon or publishable key>
NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000
```

Use the anon/publishable key only. Do not put the `service_role` key in `.env.local`, source code, or the browser. Keep `.env.local` private; Git ignores it. `ANTHROPIC_API_KEY` is optional and only needed for live AI-provider features. A placeholder value will not work as a key.

Restart the Next.js server after changing `.env.local` so it picks up the values.

## 5. Create your login

Start Frugalite from the second terminal:

```powershell
npm run dev -- --hostname 127.0.0.1
```

Open <http://127.0.0.1:3000/signup>, choose your own email and a password of at least 12 characters, and submit. With local email confirmation disabled, the app may sign you in immediately. If it returns to the sign-in page, use **that email and password** at <http://127.0.0.1:3000/login>.

There is no default Frugalite email, password, or pre-seeded account. The account you create is stored in the local Supabase Auth service. With the checked-in local config, email confirmation is disabled, so a confirmation message is not required. Hosted projects can have confirmation enabled separately.

## Stop and restart

- Stop Next.js with `Ctrl+C` in its terminal.
- Stop local Supabase with `$env:SUPABASE_HOME = "$PWD\.supabase-home"; npx supabase stop`. This preserves the local database for next time.
- Later, start Supabase again with the same `SUPABASE_HOME` command and `npx supabase start`.

Keep the Supabase endpoints bound to local development. Do not expose the local API, database, Studio, or Mailpit ports to a public network.

## References

- [Supabase local development](https://supabase.com/docs/guides/local-development)
- [Supabase CLI installation and startup](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [Supabase migrations](https://supabase.com/docs/guides/local-development/database-migrations)
