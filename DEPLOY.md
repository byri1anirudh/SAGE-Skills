# Deploy SkillSetu on Vercel

One Vercel project serves the website, the API, and the Expo web app at `/m`. Production data is Postgres (`DATABASE_URL`). Local development stays on SQLite.

## Vercel project settings

Create a project from this repo and set:

| Setting | Value |
| --- | --- |
| Framework Preset | Next.js |
| Root Directory | `apps/web` |
| Node.js Version | 22.x |
| Install Command | `corepack enable && corepack prepare pnpm@10.33.4 --activate && cd ../.. && pnpm install --frozen-lockfile` |
| Build Command | `corepack enable && corepack prepare pnpm@10.33.4 --activate && pnpm vercel-build` |
| Output Directory | leave empty (Next.js default) |
| Include source files outside of the Root Directory | Enabled |

`apps/web/vercel.json` already sets the install and build commands. After the Root Directory is `apps/web`, leave those two fields as the values from `vercel.json` if the dashboard shows them.

The install command runs from `apps/web`, steps back to the repo root, and installs the whole pnpm workspace. The phone export needs `apps/mobile`, so a filtered install of only the web package is not enough.

`pnpm vercel-build` then:

1. Generates the Prisma client from `prisma/schema.postgresql.prisma`.
2. Runs `prisma migrate deploy` (the SQL in `prisma/migrations`).
3. Seeds Kavya and the sample league only when `kavya@sesacademy.in` is missing (`SEED_MODE=if-empty`).
4. Exports the Expo web app into `public/m` with base path `/m`.
5. Runs `next build`.

Later deploys apply pending migrations and leave existing accounts alone. Set `SEED_ON_BUILD=false` to skip step 3.

## Environment variables

Set these on the Vercel project (Production, and Preview if you want preview databases). Do not commit real values.

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection the app uses at runtime. Neon pooled URL or Vercel Postgres `POSTGRES_PRISMA_URL`. |
| `DIRECT_URL` | Yes when `DATABASE_URL` is pooled | Direct Postgres URL used by `prisma migrate deploy`. Neon direct host, or Vercel Postgres `POSTGRES_URL_NON_POOLING`. If this is unset, the build copies `DATABASE_URL`. |
| `JWT_ACCESS_SECRET` | Yes | Random string, at least 32 characters. Signs access JWTs. |
| `CORS_ORIGINS` | No | Comma-separated origins allowed to call `/api` from another site. The phone UI at `/m` is same-origin and does not need to be listed. |
| `SEED_ON_BUILD` | No | `false` skips the demo seed during the build. Any other value, including unset, seeds when Kavya is missing. |
| `SEED_MODE` | No | The build sets `if-empty` itself. You only set this for a manual seed. |
| `EXPO_PUBLIC_API_URL` | No | Do not set this on the Vercel project. The `/m` export forces `same-origin`. Use it only for a local Expo preview that should call a remote API. |

### Neon

```
DATABASE_URL=postgresql://USER:PASSWORD@ep-example-pooler.region.aws.neon.tech/neondb?sslmode=require&pgbouncer=true
DIRECT_URL=postgresql://USER:PASSWORD@ep-example.region.aws.neon.tech/neondb?sslmode=require
JWT_ACCESS_SECRET=<at least 32 random characters>
```

Use the **pooled** host (the hostname contains `-pooler`) plus `pgbouncer=true` for `DATABASE_URL`. Use the **direct** host for `DIRECT_URL`.

### Vercel Postgres

```
DATABASE_URL=<POSTGRES_PRISMA_URL>
DIRECT_URL=<POSTGRES_URL_NON_POOLING>
JWT_ACCESS_SECRET=<at least 32 random characters>
```

## What you open after deploy

- Website and learning app: `https://<your-project>.vercel.app`
- Phone app (Expo web): `https://<your-project>.vercel.app/m`
- Health check: `https://<your-project>.vercel.app/api/health`

Demo account after the first successful build:

- Email: `kavya@sesacademy.in`
- Password: `LearnFree1!`

## One-time migration and seed (without a rebuild)

From a machine that has the repo and the production URLs:

```bash
cd apps/web
export DATABASE_URL="postgresql://..."
export DIRECT_URL="postgresql://..."   # same value as DATABASE_URL when you are not using a pooler
pnpm exec prisma generate --schema prisma/schema.postgresql.prisma
pnpm db:deploy
pnpm db:seed:if-empty
```

`pnpm db:seed` (no `:if-empty`) deletes and recreates Kavya and the `@skillsetu.local` league rows. Learner accounts with other emails are left in place.

Local SQLite is unchanged by these commands as long as `DATABASE_URL` points at Postgres. Local setup is still:

```bash
cp apps/web/.env.example apps/web/.env
pnpm --filter @skillsetu/web exec prisma generate
pnpm --filter @skillsetu/web db:migrate
pnpm db:seed
```
