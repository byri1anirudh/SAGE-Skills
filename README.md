# SkillSetu by SES Academy

SkillSetu is a free, Duolingo-style learning app for **digital marketing**. Lessons, hearts, streaks, and certificates are free. There is no subscription and no paywall. More skills can be added later as versioned content packs.

## What’s in the repo

- `apps/web` — Next.js site and learning app (port **4317**)
- `apps/mobile` — Expo app, including an Expo web preview (port **4318**)
- `apps/web/src/app/api` — accounts, lesson sessions, XP, streaks, hearts, briefs, and the league
- `packages/content` — Digital Marketing pack `1.0.0` (Skill → Unit → Lesson → Exercise)
- `packages/engine` — grading, streaks, hearts, XP, badges, and client-brief scoring
- `packages/ui` — Mayu the peacock and the icon set
- `packages/config` — peacock teal design tokens

## Requirements

Node.js 22 and pnpm 10. The repo pins `packageManager` to pnpm 10.33.4.

## Run it locally

```bash
pnpm install
cp apps/web/.env.example apps/web/.env
# Put a random string of at least 32 characters in JWT_ACCESS_SECRET
pnpm --filter @skillsetu/web exec prisma generate
pnpm --filter @skillsetu/web db:migrate
pnpm db:seed
pnpm dev:web
```

Web app: [SkillSetu](http://127.0.0.1:4317)

In another terminal:

```bash
pnpm dev:mobile
```

Expo web: [SkillSetu mobile](http://localhost:4318)

SAGE Skills also exports as a static site. From `apps/mobile`:

```bash
EXPO_PUBLIC_OFFLINE=1 pnpm exec expo export --platform web --output-dir dist
node scripts/patch-web-index.mjs
```

Open `dist/index.html` from the site root. Narration audio is generated with `node apps/mobile/scripts/generate-audio.mjs` (Indian English, offline mp3s). On a laptop the lesson uses the full window; phones keep the stacked layout. Chapters 1–5 are in the current web build. The companion is a peacock egg: it wobbles in chapter 1, cracks in chapter 2, glows through the cracks in chapter 3, sheds shell in chapter 4, and hatches a damp peachick after 4.1–4.4. Through chapter 5 the chick stays featherless and dries a little with each finished section.

The phone app talks to the API at `http://127.0.0.1:4317`. Override that with `EXPO_PUBLIC_API_URL` if the API is elsewhere.

A sideload Android review build (`EXPO_PUBLIC_OFFLINE=1`) skips login and keeps XP, streaks, hearts, and lessons on the device. Install steps are in [apps/mobile/REVIEW.md](apps/mobile/REVIEW.md).

Local data is SQLite at `apps/web/prisma/dev.db`. Production on Vercel uses Postgres. Settings, env vars, and the phone preview at `/m` are in [DEPLOY.md](DEPLOY.md).

### Demo account

After seeding:

- Email: `kavya@sesacademy.in`
- Password: `LearnFree1!`

Kavya already has 245 XP, a 6-day streak, and a few lessons done. League rows ending in `@skillsetu.local` are fictional samples.

## Tests

```bash
pnpm --filter @skillsetu/engine test
pnpm --filter @skillsetu/web test
CHROME_PATH=/usr/local/bin/google-chrome pnpm --filter @skillsetu/web test:e2e
```

Engine tests cover grading, streaks, hearts, and XP. API tests cover signup, refresh-token rotation, hearts, lesson XP, and the lock on later lessons. The Playwright test signs up, misses one question, finishes the first lesson, and checks that the league shows 10 XP.

GitHub Actions (`.github/workflows/ci.yml`) runs the same suite against SQLite. A Vercel deploy uses Postgres and is described in [DEPLOY.md](DEPLOY.md).

## Known gaps

- A learner can still play on this device before creating an account. That guest path grades in the browser, so those answer keys are in the web bundle. Signed-in lessons are graded only on the server.
- Hearts refill for free. They are never sold.
- Certificates record that a unit was finished. They are not proctored credentials.
- League “sample learner” rows are placeholders, not real people.
- There is no SMS login, push notification, Hindi copy, or AI coach. Writing tasks use the published character rules.
- Rate limiting is in memory for this single server process.
- The Expo web preview and the review APK both use the winding path. The APK is a sideload review build, not a Play Store listing. See [apps/mobile/REVIEW.md](apps/mobile/REVIEW.md).
