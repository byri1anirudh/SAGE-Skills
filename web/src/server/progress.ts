import { randomBytes } from "node:crypto";
import type { Prisma, User } from "@prisma/client";
import {
  buildLesson,
  dailyChallengeExercises,
  drillExercises,
  lessonById,
  listLessons,
  reviewExercises,
  type Exercise,
} from "@skillsetu/content";
import {
  checkSession,
  continueSession,
  createSession,
  currentExercise,
  BRIEF_XP,
  applyActivityStreak,
  heartsAfterMistake,
  heartsCostApplies,
  istDate,
  refillHearts,
  replayAttempts,
  scoreBrief,
  type BriefInput,
  refillHeartsOverTime,
  sessionAccuracy,
  toPublicExercise,
  weekKey,
  withAnswer,
  type LessonAnswer,
  type LessonKind,
  type LessonSession,
  type PublicExercise,
  type SubmittedAttempt,
} from "@skillsetu/engine";
import { settleLesson, unitComplete, type LessonSummary, type Progress } from "@/lib/progress";
import { prisma } from "./db";

type FinishedLesson = {
  done: true;
  summary: LessonSummary;
  progress: Progress;
  certificates: { code: string; title: string; issuedAt: string }[];
};

const userInclude = {
  completions: true,
  mistakes: true,
  briefs: true,
  replays: true,
  certificates: true,
} as const;

export type FullUser = NonNullable<Awaited<ReturnType<typeof loadUser>>>;

export async function loadUser(id: string) {
  return prisma.user.findUnique({ where: { id }, include: userInclude });
}

/** Passive heart refill and the weekly XP reset run on read, using the server clock. */
export async function refreshClocks(userId: string) {
  const user = await loadUser(userId);
  if (!user) return null;
  const now = new Date();
  const today = istDate(now);
  const hearts = refillHeartsOverTime(user.hearts, user.heartsUpdatedAt.getTime(), now.getTime());
  const week = weekKey(today);
  const weeklyXp = user.weekKey === week ? user.weeklyXp : 0;
  const dailyXp = user.dailyDate === today ? user.dailyXp : 0;
  if (
    hearts.hearts !== user.hearts ||
    weeklyXp !== user.weeklyXp ||
    user.weekKey !== week ||
    dailyXp !== user.dailyXp ||
    user.dailyDate !== today
  ) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        hearts: hearts.hearts,
        heartsUpdatedAt: new Date(hearts.updatedAtMs),
        weeklyXp,
        weekKey: week,
        dailyXp,
        dailyDate: today,
      },
    });
  }
  return loadUser(userId);
}

export function toProgress(user: FullUser): Progress {
  const today = istDate();
  return {
    onboarded: true,
    name: user.name,
    skill: "dm",
    goal: user.goal,
    dailyGoal: user.dailyGoalMin,
    xp: user.xp,
    weeklyXp: user.weeklyXp,
    week: user.weekKey,
    streak: user.streak,
    lastActive: user.lastActive,
    hearts: user.hearts,
    heartsUpdatedAt: user.heartsUpdatedAt.getTime(),
    completed: user.completions.map((row) => row.lessonId),
    perfect: user.perfectCount,
    mistakes: user.mistakes.map((row) => row.exerciseId),
    daily: { date: today, xp: user.dailyDate === today ? user.dailyXp : 0 },
    challengeDate: user.challengeDate,
    briefs: user.briefs.map((row) => ({
      id: row.briefId,
      title: row.title,
      score: row.score,
      date: row.createdAt.toISOString().slice(0, 10),
    })),
    sound: user.sound,
    joined: user.createdAt.toISOString().slice(0, 10),
    replays: Object.fromEntries(user.replays.map((row) => [row.lessonId, { date: row.day, count: row.count }])),
  };
}

export function publicUser(user: FullUser) {
  return {
    id: user.id,
    email: user.email,
    progress: toProgress(user),
    certificates: user.certificates.map((row) => ({
      code: row.code,
      title: row.title,
      issuedAt: row.issuedAt.toISOString(),
    })),
  };
}

function exercisesFor(
  kind: LessonKind,
  lessonId: string | null,
  drillType: Exercise["type"] | null,
  progress: Progress,
) {
  if (kind === "lesson") {
    const lesson = lessonById(lessonId ?? "");
    if (!lesson) return null;
    const current = listLessons().find((item) => !progress.completed.includes(item.id));
    const unlocked = progress.completed.includes(lesson.id) || current?.id === lesson.id;
    if (!unlocked) return { error: "That lesson is still locked" as const };
    return {
      exercises: buildLesson(lesson.unitIndex, lesson.lessonIndex),
      title: lesson.title,
      lessonId: lesson.id,
      repeat: progress.completed.includes(lesson.id),
    };
  }
  if (kind === "challenge") {
    const day = Math.floor(Date.now() / 86400000);
    return { exercises: dailyChallengeExercises(day), title: "Daily Challenge", lessonId: null, repeat: false };
  }
  if (kind === "review") {
    const exercises = reviewExercises(progress.mistakes);
    if (!exercises.length) return { error: "No mistakes to review" as const };
    return { exercises, title: "Mistakes Review", lessonId: null, repeat: false };
  }
  if (kind === "drill") {
    if (!drillType) return { error: "Pick a skill drill" as const };
    const exercises = drillExercises(drillType);
    if (!exercises.length) return { error: "No drills for that skill" as const };
    return { exercises, title: "Skill drill", lessonId: null, repeat: false };
  }
  return { error: "Unknown lesson" as const };
}

export async function openSession(
  userId: string,
  kind: LessonKind,
  lessonId: string | null,
  drillType: Exercise["type"] | null = null,
) {
  const user = await refreshClocks(userId);
  if (!user) return { error: "Sign in required", status: 401 as const };
  if (user.hearts <= 0 && heartsCostApplies(kind)) return { error: "Out of hearts", status: 403 as const };
  const built = exercisesFor(kind, lessonId, drillType, toProgress(user));
  if (!built) return { error: "Lesson not found", status: 404 as const };
  if ("error" in built) return { error: built.error, status: 403 as const };
  const row = await prisma.lessonSessionRow.create({ data: { userId, state: "{}" } });
  const session = createSession({
    id: row.id,
    kind,
    exercises: built.exercises,
    title: built.title,
    lessonId: built.lessonId,
    repeat: built.repeat,
  });
  await prisma.lessonSessionRow.update({ where: { id: row.id }, data: { state: JSON.stringify(session) } });
  const current = currentExercise(session);
  return {
    sessionId: row.id,
    hearts: user.hearts,
    exercise: current ? toPublicExercise(current, session.shuffled, false) : null,
    total: session.total,
    correct: session.correct,
    title: session.title,
    kind: session.kind,
    lessonId: session.lessonId,
    repeat: session.repeat,
  };
}

function readSession(raw: string): LessonSession {
  return JSON.parse(raw) as LessonSession;
}

export async function answerSession(userId: string, sessionId: string, answer: LessonAnswer) {
  const row = await prisma.lessonSessionRow.findFirst({ where: { id: sessionId, userId, done: false } });
  if (!row) return { error: "Session not found", status: 404 as const };
  const session = withAnswer(readSession(row.state), answer);
  let outcome;
  try {
    outcome = checkSession(session);
  } catch {
    return { error: "Choose an answer first", status: 400 as const };
  }
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { error: "Sign in required", status: 401 as const };
  let hearts = user.hearts;
  if (!outcome.grade.ok) {
    hearts = heartsAfterMistake(hearts, session.kind);
    await prisma.mistake.upsert({
      where: { userId_exerciseId: { userId, exerciseId: outcome.exerciseId } },
      update: {},
      create: { userId, exerciseId: outcome.exerciseId },
    });
  } else if (session.kind === "review") {
    await prisma.mistake.deleteMany({ where: { userId, exerciseId: outcome.exerciseId } });
  }
  if (hearts !== user.hearts) {
    await prisma.user.update({ where: { id: userId }, data: { hearts, heartsUpdatedAt: new Date() } });
  }
  await prisma.lessonSessionRow.update({ where: { id: row.id }, data: { state: JSON.stringify(outcome.session) } });
  const exercise = currentExercise(outcome.session);
  return {
    ok: outcome.grade.ok,
    grade: outcome.grade,
    explain: outcome.explain,
    hearts,
    reveal: {
      mcqIndex: exercise?.type === "mcq" ? Number(exercise.answer) : undefined,
      spotId: exercise?.type === "spot" ? exercise.correct : undefined,
    },
  };
}

export async function advanceSession(userId: string, sessionId: string) {
  const row = await prisma.lessonSessionRow.findFirst({ where: { id: sessionId, userId } });
  if (!row) return { error: "Session not found", status: 404 as const };
  if (row.done && row.result) return JSON.parse(row.result) as FinishedLesson;
  const session = readSession(row.state);
  let advanced;
  try {
    advanced = continueSession(session);
  } catch {
    return { error: "Check the answer before continuing", status: 400 as const };
  }
  if (!advanced.done) {
    await prisma.lessonSessionRow.update({ where: { id: row.id }, data: { state: JSON.stringify(advanced.session) } });
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const current = currentExercise(advanced.session);
    const blocked = (user?.hearts ?? 0) <= 0 && heartsCostApplies(session.kind);
    return {
      done: false as const,
      blocked,
      hearts: user?.hearts ?? 0,
      exercise: current ? toPublicExercise(current, advanced.session.shuffled, Boolean(advanced.session.tries[current.id])) : null,
      correct: advanced.session.correct,
      total: advanced.session.total,
    };
  }
  return finishSession(userId, row.id, advanced.session);
}

async function finishSession(userId: string, sessionId: string, session: LessonSession) {
  const key = `session:${sessionId}`;
  const existing = await prisma.xpEvent.findUnique({ where: { idempotencyKey: key } });
  if (existing) {
    const row = await prisma.lessonSessionRow.findUnique({ where: { id: sessionId } });
    if (row?.result) return JSON.parse(row.result) as FinishedLesson;
  }
  const user = await loadUser(userId);
  if (!user) return { error: "Sign in required", status: 401 as const };
  const before = toProgress(user);
  const settled = settleLesson(before, session);
  const next = settled.progress;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          xp: next.xp,
          weeklyXp: next.weeklyXp,
          weekKey: next.week,
          streak: next.streak,
          lastActive: next.lastActive,
          hearts: next.hearts,
          heartsUpdatedAt: next.hearts !== user.hearts ? new Date() : user.heartsUpdatedAt,
          perfectCount: next.perfect,
          dailyDate: next.daily.date,
          dailyXp: next.daily.xp,
          challengeDate: next.challengeDate,
        },
      });
      if (session.kind === "lesson" && session.lessonId && !session.repeat) {
        await tx.completion.upsert({
          where: { userId_lessonId: { userId, lessonId: session.lessonId } },
          update: {},
          create: { userId, lessonId: session.lessonId },
        });
      }
      const lessonKey = session.lessonId ?? session.title;
      const replay = next.replays[lessonKey];
      if (replay) {
        await tx.replay.upsert({
          where: { userId_lessonId_day: { userId, lessonId: lessonKey, day: replay.date } },
          update: { count: replay.count },
          create: { userId, lessonId: lessonKey, day: replay.date, count: replay.count },
        });
      }
      await tx.xpEvent.create({
        data: { userId, amount: settled.summary.xp, reason: session.kind, sourceId: sessionId, idempotencyKey: key },
      });
      await issueCertificates(tx, userId, next.completed);
    });
  } catch (err) {
    const again = await prisma.xpEvent.findUnique({ where: { idempotencyKey: key } });
    const row = await prisma.lessonSessionRow.findUnique({ where: { id: sessionId } });
    if (again && row?.result) return JSON.parse(row.result) as FinishedLesson;
    throw err;
  }
  const fresh = await refreshClocks(userId);
  const payload: FinishedLesson = {
    done: true as const,
    summary: { ...settled.summary, accuracy: sessionAccuracy(session) },
    progress: fresh ? toProgress(fresh) : next,
    certificates: fresh?.certificates.map((row) => ({
      code: row.code,
      title: row.title,
      issuedAt: row.issuedAt.toISOString(),
    })) ?? [],
  };
  await prisma.lessonSessionRow.update({
    where: { id: sessionId },
    data: { done: true, state: JSON.stringify(session), result: JSON.stringify(payload) },
  });
  return payload;
}

async function issueCertificates(tx: Prisma.TransactionClient, userId: string, completed: string[]) {
  const wanted: string[] = [];
  if (unitComplete(completed, 0)) wanted.push("Marketing Basics");
  if (completed.length >= listLessons().length) wanted.push("Digital Marketing Foundations");
  for (const title of wanted) {
    const have = await tx.certificate.findFirst({ where: { userId, title } });
    if (have) continue;
    const code = `SKS-DM-${randomBytes(3).toString("hex").toUpperCase()}`;
    await tx.certificate.create({ data: { userId, title, code } });
  }
}

function heartsForLog(startHearts: number, kind: LessonKind, grades: { ok: boolean }[], refillAt?: number | null): number {
  if (!heartsCostApplies(kind)) return startHearts;
  const wrongs = grades.filter((grade) => !grade.ok).length;
  if (refillAt == null) return Math.max(0, startHearts - wrongs);
  const before = grades.slice(0, refillAt).filter((grade) => !grade.ok).length;
  const after = grades.slice(refillAt).filter((grade) => !grade.ok).length;
  if (before < startHearts) return Math.max(0, startHearts - wrongs);
  return Math.max(0, 5 - after);
}

export async function submitLesson(
  userId: string,
  input: {
    clientId: string;
    kind: LessonKind;
    lessonId: string | null;
    drillType: Exercise["type"] | null;
    attempts: SubmittedAttempt[];
    startedAt?: number;
    refillAt?: number | null;
  },
) {
  const key = `finish:${input.clientId}`;
  const existingEvent = await prisma.xpEvent.findUnique({ where: { idempotencyKey: key } });
  if (existingEvent) {
    const row = await prisma.lessonSessionRow.findUnique({ where: { id: input.clientId } });
    if (row?.result) return JSON.parse(row.result) as FinishedLesson | { done: false; progress: Progress; certificates: [] };
  }
  const priorRow = await prisma.lessonSessionRow.findUnique({ where: { id: input.clientId } });
  if (priorRow && priorRow.userId !== userId) return { error: "Invalid lesson id", status: 400 as const };
  if (priorRow?.result) return JSON.parse(priorRow.result) as FinishedLesson | { done: false; progress: Progress; certificates: [] };

  const user = await refreshClocks(userId);
  if (!user) return { error: "Sign in required", status: 401 as const };
  if (user.hearts <= 0 && heartsCostApplies(input.kind)) return { error: "Out of hearts", status: 403 as const };
  const before = toProgress(user);
  const built = exercisesFor(input.kind, input.lessonId, input.drillType, before);
  if (!built) return { error: "Lesson not found", status: 404 as const };
  if ("error" in built) return { error: built.error, status: 403 as const };

  const nowMs = Date.now();
  const startedAt = Math.min(nowMs, Math.max(nowMs - 2 * 60 * 60 * 1000, input.startedAt ?? nowMs));
  const replay = replayAttempts({
    kind: input.kind,
    exercises: built.exercises,
    title: built.title,
    lessonId: built.lessonId,
    repeat: built.repeat,
    attempts: input.attempts,
    now: startedAt,
  });
  if (!replay.ok) return { error: replay.error, status: 400 as const };

  const hearts = heartsForLog(before.hearts, input.kind, replay.grades, input.refillAt);
  const adjusted = { ...before, hearts };
  const settled = replay.done ? settleLesson(adjusted, replay.session, new Date(nowMs)) : null;
  const wrongIds = [...new Set(replay.grades.filter((grade) => !grade.ok).map((grade) => grade.exerciseId))];
  const fixedIds =
    input.kind === "review" ? [...new Set(replay.grades.filter((grade) => grade.ok).map((grade) => grade.exerciseId))] : [];

  try {
    await prisma.$transaction(async (tx) => {
      for (const exerciseId of wrongIds) {
        await tx.mistake.upsert({
          where: { userId_exerciseId: { userId, exerciseId } },
          update: {},
          create: { userId, exerciseId },
        });
      }
      for (const exerciseId of fixedIds) {
        await tx.mistake.deleteMany({ where: { userId, exerciseId } });
      }
      if (!settled) {
        await tx.user.update({
          where: { id: userId },
          data: { hearts, heartsUpdatedAt: hearts !== user.hearts ? new Date() : user.heartsUpdatedAt },
        });
      } else {
        const next = settled.progress;
        await tx.user.update({
          where: { id: userId },
          data: {
            xp: next.xp,
            weeklyXp: next.weeklyXp,
            weekKey: next.week,
            streak: next.streak,
            lastActive: next.lastActive,
            hearts: next.hearts,
            heartsUpdatedAt: next.hearts !== user.hearts ? new Date() : user.heartsUpdatedAt,
            perfectCount: next.perfect,
            dailyDate: next.daily.date,
            dailyXp: next.daily.xp,
            challengeDate: next.challengeDate,
          },
        });
        if (replay.session.kind === "lesson" && replay.session.lessonId && !replay.session.repeat) {
          await tx.completion.upsert({
            where: { userId_lessonId: { userId, lessonId: replay.session.lessonId } },
            update: {},
            create: { userId, lessonId: replay.session.lessonId },
          });
        }
        const lessonKey = replay.session.lessonId ?? replay.session.title;
        const replayCount = next.replays[lessonKey];
        if (replayCount) {
          await tx.replay.upsert({
            where: { userId_lessonId_day: { userId, lessonId: lessonKey, day: replayCount.date } },
            update: { count: replayCount.count },
            create: { userId, lessonId: lessonKey, day: replayCount.date, count: replayCount.count },
          });
        }
        await issueCertificates(tx, userId, next.completed);
      }
      await tx.xpEvent.create({
        data: {
          userId,
          amount: settled?.summary.xp ?? 0,
          reason: replay.done ? input.kind : "partial",
          sourceId: input.clientId,
          idempotencyKey: key,
        },
      });
    });
  } catch (err) {
    const again = await prisma.xpEvent.findUnique({ where: { idempotencyKey: key } });
    const row = await prisma.lessonSessionRow.findUnique({ where: { id: input.clientId } });
    if (again && row?.result) return JSON.parse(row.result) as FinishedLesson | { done: false; progress: Progress; certificates: [] };
    throw err;
  }

  const fresh = await refreshClocks(userId);
  const progress = fresh ? toProgress(fresh) : adjusted;
  const certificates =
    fresh?.certificates.map((row) => ({ code: row.code, title: row.title, issuedAt: row.issuedAt.toISOString() })) ?? [];
  const payload = settled
    ? {
        done: true as const,
        summary: { ...settled.summary, accuracy: sessionAccuracy(replay.session) },
        progress,
        certificates,
      }
    : { done: false as const, progress, certificates: [] as [] };
  await prisma.lessonSessionRow.upsert({
    where: { id: input.clientId },
    update: { done: replay.done, state: JSON.stringify(replay.session), result: JSON.stringify(payload) },
    create: { id: input.clientId, userId, done: replay.done, state: JSON.stringify(replay.session), result: JSON.stringify(payload) },
  });
  return payload;
}

export async function refillUserHearts(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: { hearts: refillHearts(), heartsUpdatedAt: new Date() },
  });
  return refreshClocks(userId);
}

export async function updateProfile(
  userId: string,
  patch: { name?: string; goal?: string; dailyGoalMin?: number; sound?: boolean },
) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      name: patch.name,
      goal: patch.goal,
      dailyGoalMin: patch.dailyGoalMin,
      sound: patch.sound,
    },
  });
  return refreshClocks(userId);
}

export async function saveBrief(userId: string, input: BriefInput) {
  const user = await refreshClocks(userId);
  if (!user) return { error: "Sign in required", status: 401 as const };
  const scored = scoreBrief(input);
  const before = toProgress(user);
  const first = !before.briefs.some((brief) => brief.id === "bakery");
  const today = istDate();
  const streak = first ? applyActivityStreak(before, today) : null;
  const week = weekKey(today);
  const title = "Instagram campaign — Chennai Bakes";
  await prisma.$transaction(async (tx) => {
    if (first && streak) {
      await tx.user.update({
        where: { id: userId },
        data: {
          xp: before.xp + BRIEF_XP,
          weeklyXp: (before.week === week ? before.weeklyXp : 0) + BRIEF_XP,
          weekKey: week,
          streak: streak.streak,
          lastActive: streak.lastActive,
          dailyDate: today,
          dailyXp: (before.daily.date === today ? before.daily.xp : 0) + BRIEF_XP,
        },
      });
      await tx.xpEvent.create({
        data: {
          userId,
          amount: BRIEF_XP,
          reason: "brief",
          sourceId: "bakery",
          idempotencyKey: `brief:${userId}:bakery`,
        },
      });
    }
    await tx.briefSubmission.deleteMany({ where: { userId, briefId: "bakery" } });
    await tx.briefSubmission.create({
      data: { userId, briefId: "bakery", title, score: scored.score, payload: JSON.stringify(input) },
    });
  });
  const fresh = await refreshClocks(userId);
  return {
    score: scored.score,
    feedback: scored.feedback,
    first,
    progress: fresh ? toProgress(fresh) : before,
  };
}

export async function leaderboard() {
  const today = istDate();
  const week = weekKey(today);
  const users = await prisma.user.findMany({
    where: { weekKey: week },
    orderBy: [{ weeklyXp: "desc" }, { name: "asc" }],
    take: 30,
    select: { id: true, name: true, email: true, weeklyXp: true, streak: true },
  });
  return {
    week,
    learners: users.map((user) => ({
      id: user.id,
      name: user.name || "Learner",
      xp: user.weeklyXp,
      streak: user.streak,
      sample: user.email.endsWith("@skillsetu.local"),
    })),
  };
}

export type { PublicExercise, User };
