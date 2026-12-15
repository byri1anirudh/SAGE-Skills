import { listLessons, pack } from "@skillsetu/content";
import {
  BRIEF_XP,
  applyActivityStreak,
  awardLessonXp,
  heartsAfterReview,
  istDate,
  reconcileStreak,
  refillHeartsOverTime,
  sessionAccuracy,
  weekKey,
  type LessonSession,
} from "@skillsetu/engine";
import type { AccountUser, Progress } from "./api";

/** Inlined by Metro. Unset for Expo web and the Vercel /m export, so those builds still use the API. */
export const OFFLINE = process.env.EXPO_PUBLIC_OFFLINE === "1";

export const STORAGE_KEY = "skillsetu.offline.v1";

export interface OfflineState {
  onboarded: boolean;
  lastActive: string | null;
  week: string;
  replays: Record<string, { date: string; count: number }>;
  heartsUpdatedAt: number;
  user: AccountUser;
}

export function emptyOffline(name = "", now = new Date()): OfflineState {
  const today = istDate(now);
  const progress: Progress = {
    name,
    xp: 0,
    weeklyXp: 0,
    streak: 0,
    hearts: 5,
    completed: [],
    perfect: 0,
    mistakes: [],
    dailyGoal: 10,
    daily: { date: today, xp: 0 },
    challengeDate: null,
    briefs: [],
  };
  return {
    onboarded: false,
    lastActive: null,
    week: weekKey(today),
    replays: {},
    heartsUpdatedAt: now.getTime(),
    user: { id: "guest", email: "", progress, certificates: [] },
  };
}

export function normalizeOffline(raw: Partial<OfflineState> | null | undefined, now = new Date()): OfflineState {
  const today = istDate(now);
  const base = emptyOffline(raw?.user?.progress?.name ?? "", now);
  if (!raw?.user?.progress) return base;
  const merged: OfflineState = {
    ...base,
    ...raw,
    user: {
      ...base.user,
      ...raw.user,
      certificates: raw.user.certificates ?? [],
      progress: { ...base.user.progress, ...raw.user.progress },
    },
  };
  const streak = reconcileStreak({ streak: merged.user.progress.streak, lastActive: merged.lastActive }, today);
  const hearts = refillHeartsOverTime(merged.user.progress.hearts, merged.heartsUpdatedAt || now.getTime(), now.getTime());
  const week = weekKey(today);
  return {
    ...merged,
    lastActive: streak.lastActive,
    week,
    replays: merged.replays ?? {},
    heartsUpdatedAt: hearts.updatedAtMs,
    user: {
      ...merged.user,
      progress: {
        ...merged.user.progress,
        streak: streak.streak,
        hearts: hearts.hearts,
        weeklyXp: merged.week === week ? merged.user.progress.weeklyXp : 0,
        daily: merged.user.progress.daily?.date === today ? merged.user.progress.daily : { date: today, xp: 0 },
        completed: merged.user.progress.completed ?? [],
        mistakes: merged.user.progress.mistakes ?? [],
        briefs: merged.user.progress.briefs ?? [],
      },
    },
  };
}

function unitDone(completed: string[], unitIndex: number) {
  const lessons = listLessons().filter((lesson) => lesson.unitIndex === unitIndex);
  return lessons.length > 0 && lessons.every((lesson) => completed.includes(lesson.id));
}

function withCertificates(existing: AccountUser["certificates"], completed: string[], now: Date) {
  const wanted: string[] = [];
  if (unitDone(completed, 0)) wanted.push("Marketing Basics");
  if (completed.length > 0 && completed.length >= listLessons().length) wanted.push("Digital Marketing Foundations");
  const next = existing.slice();
  for (const title of wanted) {
    if (next.some((item) => item.title === title)) continue;
    next.push({
      title,
      code: `SKS-DM-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
      issuedAt: now.toISOString(),
    });
  }
  return next;
}

/** Hearts and mistakes are already applied as each answer is checked. This only settles XP, streak, and completion. */
export function finishOfflineLesson(state: OfflineState, session: LessonSession, now = new Date()) {
  const today = istDate(now);
  const progress = state.user.progress;
  const accuracy = sessionAccuracy(session);
  const lessonKey = session.lessonId ?? session.title;
  const prior = state.replays[lessonKey];
  const replaysAlreadyToday = prior?.date === today ? prior.count : 0;
  const award = awardLessonXp({
    kind: session.kind,
    repeat: session.repeat,
    accuracy,
    replaysAlreadyToday,
  });
  const completed =
    session.kind === "lesson" && session.lessonId && !session.repeat ? [...progress.completed, session.lessonId] : progress.completed;
  const streak = applyActivityStreak({ streak: progress.streak, lastActive: state.lastActive }, today);
  const hearts = session.kind === "review" ? heartsAfterReview(progress.hearts) : progress.hearts;
  const week = weekKey(today);
  const nextProgress: Progress = {
    ...progress,
    xp: progress.xp + award.xp,
    weeklyXp: (state.week === week ? progress.weeklyXp : 0) + award.xp,
    streak: streak.streak,
    hearts,
    completed,
    perfect: progress.perfect + (award.perfect ? 1 : 0),
    daily: { date: today, xp: (progress.daily.date === today ? progress.daily.xp : 0) + award.xp },
    challengeDate: session.kind === "challenge" ? today : progress.challengeDate,
  };
  const next: OfflineState = {
    ...state,
    lastActive: streak.lastActive,
    week,
    replays:
      session.kind === "lesson" && session.repeat
        ? { ...state.replays, [lessonKey]: { date: today, count: replaysAlreadyToday + 1 } }
        : state.replays,
    heartsUpdatedAt: hearts !== progress.hearts ? now.getTime() : state.heartsUpdatedAt,
    user: {
      ...state.user,
      progress: nextProgress,
      certificates: withCertificates(state.user.certificates, completed, now),
    },
  };
  return {
    state: next,
    summary: { xp: award.xp, accuracy, extended: streak.extended, streak: streak.streak },
  };
}

/** First Chennai Bakes submission awards 50 XP. Later edits keep the score and do not add XP again. */
export function applyOfflineBrief(state: OfflineState, score: number, now = new Date()) {
  const today = istDate(now);
  const progress = state.user.progress;
  const first = !progress.briefs.some((brief) => brief.id === "bakery");
  const briefs = progress.briefs
    .filter((brief) => brief.id !== "bakery")
    .concat({ id: "bakery", title: "Instagram campaign — Chennai Bakes", score, date: today });
  if (!first) {
    return { first, state: { ...state, user: { ...state.user, progress: { ...progress, briefs } } } };
  }
  const streak = applyActivityStreak({ streak: progress.streak, lastActive: state.lastActive }, today);
  const week = weekKey(today);
  const nextProgress: Progress = {
    ...progress,
    briefs,
    xp: progress.xp + BRIEF_XP,
    weeklyXp: (state.week === week ? progress.weeklyXp : 0) + BRIEF_XP,
    streak: streak.streak,
    daily: { date: today, xp: (progress.daily.date === today ? progress.daily.xp : 0) + BRIEF_XP },
  };
  return {
    first,
    state: {
      ...state,
      lastActive: streak.lastActive,
      week,
      user: { ...state.user, progress: nextProgress },
    },
  };
}

export function sampleLeague(name: string, xp: number) {
  const you = { name: `${name.trim() || "Guest"} (you)`, xp, sample: false };
  const samples = pack.leagueSample.map((row) => ({
    name: `${row.name} · Sample`,
    xp: row.xp,
    sample: true,
  }));
  return [you, ...samples].sort((a, b) => b.xp - a.xp || (a.sample === b.sample ? 0 : a.sample ? 1 : -1));
}
