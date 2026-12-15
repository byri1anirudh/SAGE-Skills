# SkillSetu milestones

## 1. Monorepo, design tokens, Mayu

Scaffolded a pnpm + Turborepo TypeScript monorepo:

- `apps/web` — Next.js (App Router) + Tailwind, Nunito, port 4317
- `apps/mobile` — Expo (React Native) shell, named SkillSetu
- `packages/config` — peacock teal design tokens (`#0E7490` and the prototype palette)
- `packages/ui` — inline SVG for Mayu (happy, cheer, sad, think) and the prototype icon set

The web home page shows the four moods, chunky shadowed buttons, and the palette.

Screenshots:

- `docs/screenshots/m1-mayu-desktop.png`
- `docs/screenshots/m1-mayu-mobile.png`

## 2. Content pack and lesson engine

`packages/content` ships Digital Marketing `1.0.0`: 6 units, 26 lessons, the flagship six-exercise lesson, and the prototype pools. The public catalog omits answer keys.

`packages/engine` grades every exercise type, including the 30-character Google Ads rules and the 30–60 character SEO title rules. It also owns streaks (Asia/Kolkata), hearts, XP (with a replay cap), badges, client-brief scoring, and the lesson session (a miss is asked again). Vitest: 14 tests passing.

No new screens in this milestone. The player that uses the engine is milestone 3.

## 3. Landing page, learning path, and lesson player

The marketing site is at `/`. `/learn` is the phone-framed app: onboarding, the winding path, and a lesson player for multiple choice, tap-to-fill, funnel ordering, spot-the-mistake, Google Ads headlines, and SEO titles, plus the celebration screen.

A scripted pass completed the flagship lesson: a wrong answer dropped hearts from 5 to 4, the miss was asked again, and the learner finished with 10 XP, 83% accuracy, and a 1-day streak.

Grading still runs in the browser in this milestone. The API in milestone 4 becomes the authority for XP, streaks, and hearts.

Screenshots:

- `docs/screenshots/m3-landing-desktop.png`
- `docs/screenshots/m3-landing-mobile.png`
- `docs/screenshots/m3-learn-desktop.png`
- `docs/screenshots/m3-welcome-mobile.png`
- `docs/screenshots/m3-onboarding-skill.png`
- `docs/screenshots/m3-path-mobile.png`
- `docs/screenshots/m3-path-after-lesson.png`
- `docs/screenshots/m3-lesson-mcq.png`
- `docs/screenshots/m3-lesson-wrong.png`
- `docs/screenshots/m3-lesson-fill.png`
- `docs/screenshots/m3-lesson-order.png`
- `docs/screenshots/m3-lesson-spot.png`
- `docs/screenshots/m3-lesson-headline.png`
- `docs/screenshots/m3-lesson-meta.png`
- `docs/screenshots/m3-lesson-complete.png`

## 4. Accounts, server scoring, hearts, and the leaderboard API

Email and password accounts (JWT access token plus rotating refresh cookie). A reused refresh token revokes that user's sessions. XP, streaks (Asia/Kolkata), hearts, and lesson unlocks are stored in SQLite through Prisma. The same models are in `schema.postgresql.prisma` for production. Logged-in lessons are graded on the server; the client only receives the public exercise and, after Check, which multiple-choice or hotspot was right.

A scripted signup completed the flagship lesson: one miss dropped hearts from 5 to 4, the miss was asked again, and the account finished with 10 XP and a 1-day streak. Vitest: 4 API tests plus the 14 engine tests.

Guest play on this device still grades in the browser, so answer keys remain in that code path. Signed-in scoring does not trust the browser.

Screenshots:

- `docs/screenshots/m4-signup-desktop.png`
- `docs/screenshots/m4-signup-mobile.png`
- `docs/screenshots/m4-path-desktop.png`
- `docs/screenshots/m4-path-mobile.png`
- `docs/screenshots/m4-lesson-mcq.png`
- `docs/screenshots/m4-lesson-wrong.png`
- `docs/screenshots/m4-lesson-complete.png`
- `docs/screenshots/m4-path-after-lesson.png`

## 5. Practice hub, client brief, league, and profile

Practice has the daily 3-question sprint, the Chennai Bakes brief, mistake review, and four skill drills. The brief rubric lives in the lesson engine. The first submission awards 50 XP; a signed-in learner's score is saved by the API. A full plan scores 100 and lands in the portfolio.

The Bronze league ranks weekly XP, marks the promotion and demotion zones, and labels fictional rows as sample learners. Profile shows the six badges, certificate progress, portfolio, daily goal, and logout. Hearts stay free.

Screenshots:

- `docs/screenshots/m5-practice-desktop.png`
- `docs/screenshots/m5-practice-mobile.png`
- `docs/screenshots/m5-brief-desktop.png`
- `docs/screenshots/m5-brief-score.png`
- `docs/screenshots/m5-league-desktop.png`
- `docs/screenshots/m5-league-mobile.png`
- `docs/screenshots/m5-profile-desktop.png`
- `docs/screenshots/m5-profile-mobile.png`

## 6. Expo app

`apps/mobile` is an Expo app with the same core loop: create a free account, walk the lesson list, play all six exercise types against the API, open practice and the Chennai Bakes brief, read the Bronze league, and see profile stats. Mayu is the shared SVG. Expo web is the preview build.

```bash
pnpm dev:mobile
```

Expo web: http://localhost:4318 (it listens on localhost). The API it calls is http://127.0.0.1:4317.

Screenshots:

- `docs/screenshots/m6-auth-mobile.png`
- `docs/screenshots/m6-auth-desktop.png`
- `docs/screenshots/m6-path-mobile.png`
- `docs/screenshots/m6-path-desktop.png`
- `docs/screenshots/m6-lesson-mobile.png`
- `docs/screenshots/m6-practice-mobile.png`
- `docs/screenshots/m6-league-mobile.png`
- `docs/screenshots/m6-profile-mobile.png`

## 7. End-to-end test, CI, and the README

Playwright signs up, misses one question (hearts 5 → 4), finishes the first lesson, and checks that the league row shows 10 XP. Vitest still covers the engine and the API. `.github/workflows/ci.yml` installs dependencies, pushes the SQLite schema, and runs both.

The README explains how to install, seed Kavya, and start the website and Expo web. There is no public preview URL; both apps are on localhost.
