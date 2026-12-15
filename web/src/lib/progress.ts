import { goalXp, listLessons } from "@skillsetu/content";
import {
  BRIEF_XP,
  applyActivityStreak,
  awardLessonXp,
  evaluateBadges,
  heartsAfterReview,
  istDate,
  reconcileStreak,
  refillHeartsOverTime,
  weekKey,
  sessionAccuracy,
  sessionSeconds,
  type Badge,
  type LessonKind,
  type LessonSession,
} from "@skillsetu/engine";

export const PROGRESS_KEY = "skillsetu.learn.v1";

export interface Progress {
  onboarded: boolean;
  name: string;
  skill: string;
  goal: string;
  dailyGoal: number;
  xp: number;
  weeklyXp: number;
  week: string;
  streak: number;
  lastActive: string | null;
  hearts: number;
  heartsUpdatedAt: number;
  completed: string[];
  perfect: number;
  mistakes: string[];
  daily: { date: string; xp: number };
  challengeDate: string | null;
  briefs: { id: string; title: string; score: number; date: string }[];
  sound: boolean;
  joined: string;
  replays: Record<string, { date: string; count: number }>;
}

export interface LessonSummary {
  xp: number;
  accuracy: number;
  time: string;
  extended: boolean;
  title: string;
  kind: LessonKind;
  newBadges: Badge[];
  goalMet: boolean;
  heartsEarned: boolean;
}

export function emptyProgress(now = new Date()): Progress {
  const today = istDate(now);
  return {
    onboarded: false,
    name: "",
    skill: "dm",
    goal: "",
    dailyGoal: 10,
    xp: 0,
    weeklyXp: 0,
    week: weekKey(today),
    streak: 0,
    lastActive: null,
    hearts: 5,
    heartsUpdatedAt: now.getTime(),
    completed: [],
    perfect: 0,
    mistakes: [],
    daily: { date: today, xp: 0 },
    challengeDate: null,
    briefs: [],
    sound: true,
    joined: today,
    replays: {},
  };
}

export function normalizeProgress(raw: Partial<Progress> | null, now = new Date()): Progress {
  const today = istDate(now);
  const base: Progress = { ...emptyProgress(now), ...(raw ?? {}) };
  const streak = reconcileStreak(base, today);
  const hearts = refillHeartsOverTime(base.hearts, base.heartsUpdatedAt || now.getTime(), now.getTime());
  const week = weekKey(today);
  return {
    ...base,
    streak: streak.streak,
    lastActive: streak.lastActive,
    hearts: hearts.hearts,
    heartsUpdatedAt: hearts.updatedAtMs,
    week,
    weeklyXp: base.week === week ? base.weeklyXp : 0,
    daily: base.daily?.date === today ? base.daily : { date: today, xp: 0 },
    completed: base.completed ?? [],
    mistakes: base.mistakes ?? [],
    briefs: base.briefs ?? [],
    replays: base.replays ?? {},
  };
}

export function loadProgress(now = new Date()): Progress {
  if (typeof window === "undefined") return emptyProgress(now);
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return normalizeProgress(raw ? (JSON.parse(raw) as Partial<Progress>) : null, now);
  } catch {
    return emptyProgress(now);
  }
}

export function saveProgress(progress: Progress) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
}

export function unitComplete(completed: string[], unitIndex: number): boolean {
  return listLessons()
    .filter((lesson) => lesson.unitIndex === unitIndex)
    .every((lesson) => completed.includes(lesson.id));
}

export function demoProgress(current: Progress, now = new Date()): Progress {
  const today = istDate(now);
  return normalizeProgress(
    {
      ...current,
      onboarded: true,
      name: current.name || "Kavya",
      dailyGoal: current.dailyGoal || 10,
      xp: 245,
      weeklyXp: 245,
      week: weekKey(today),
      streak: 6,
      lastActive: today,
      hearts: 4,
      heartsUpdatedAt: now.getTime(),
      completed: ["0-0", "0-1", "0-2", "0-3", "1-0", "1-1"],
      perfect: 3,
      mistakes: ["s2", "f-meta", "a5"],
      daily: { date: today, xp: 15 },
      sound: current.sound,
      joined: current.joined || today,
    },
    now,
  );
}

export function settleLesson(progress: Progress, session: LessonSession, now = new Date()): { progress: Progress; summary: LessonSummary } {
  const today = istDate(now);
  const accuracy = sessionAccuracy(session);
  const lessonKey = session.lessonId ?? session.title;
  const prior = progress.replays[lessonKey];
  const replaysAlreadyToday = prior?.date === today ? prior.count : 0;
  const award = awardLessonXp({
    kind: session.kind,
    repeat: session.repeat,
    accuracy,
    replaysAlreadyToday,
  });
  const before = evaluateBadges({
    completedCount: progress.completed.length,
    streak: progress.streak,
    perfectCount: progress.perfect,
    xp: progress.xp,
    unit1Done: unitComplete(progress.completed, 0),
    briefs: progress.briefs.length,
  });
  const completed =
    session.kind === "lesson" && session.lessonId && !session.repeat
      ? [...progress.completed, session.lessonId]
      : progress.completed;
  const streak = applyActivityStreak(progress, today);
  const hearts = session.kind === "review" ? heartsAfterReview(progress.hearts) : progress.hearts;
  const week = weekKey(today);
  const weeklyXp = (progress.week === week ? progress.weeklyXp : 0) + award.xp;
  const next: Progress = {
    ...progress,
    xp: progress.xp + award.xp,
    weeklyXp,
    week,
    streak: streak.streak,
    lastActive: streak.lastActive,
    hearts,
    completed,
    perfect: progress.perfect + (award.perfect ? 1 : 0),
    daily: { date: today, xp: (progress.daily.date === today ? progress.daily.xp : 0) + award.xp },
    challengeDate: session.kind === "challenge" ? today : progress.challengeDate,
    replays:
      session.kind === "lesson" && session.repeat
        ? { ...progress.replays, [lessonKey]: { date: today, count: replaysAlreadyToday + 1 } }
        : progress.replays,
  };
  const after = evaluateBadges({
    completedCount: next.completed.length,
    streak: next.streak,
    perfectCount: next.perfect,
    xp: next.xp,
    unit1Done: unitComplete(next.completed, 0),
    briefs: next.briefs.length,
  });
  const earned = new Set(before.filter((badge) => badge.earned).map((badge) => badge.id));
  const seconds = sessionSeconds(session, now.getTime());
  return {
    progress: next,
    summary: {
      xp: award.xp,
      accuracy,
      time: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`,
      extended: streak.extended,
      title: session.title,
      kind: session.kind,
      newBadges: after.filter((badge) => badge.earned && !earned.has(badge.id)),
      goalMet: next.daily.xp >= goalXp(next.dailyGoal),
      heartsEarned: session.kind === "review",
    },
  };
}

/** First Chennai Bakes submission awards 50 XP. Later edits keep the score and do not add XP again. */
export function applyBrief(progress: Progress, score: number, now = new Date()): { progress: Progress; first: boolean } {
  const today = istDate(now);
  const first = !progress.briefs.some((brief) => brief.id === "bakery");
  const briefs = progress.briefs
    .filter((brief) => brief.id !== "bakery")
    .concat({ id: "bakery", title: "Instagram campaign — Chennai Bakes", score, date: today });
  if (!first) return { progress: { ...progress, briefs }, first };
  const streak = applyActivityStreak(progress, today);
  const week = weekKey(today);
  return {
    first,
    progress: {
      ...progress,
      briefs,
      xp: progress.xp + BRIEF_XP,
      weeklyXp: (progress.week === week ? progress.weeklyXp : 0) + BRIEF_XP,
      week,
      daily: { date: today, xp: (progress.daily.date === today ? progress.daily.xp : 0) + BRIEF_XP },
      streak: streak.streak,
      lastActive: streak.lastActive,
    },
  };
}
