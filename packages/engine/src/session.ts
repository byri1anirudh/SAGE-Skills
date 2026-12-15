import type { Exercise } from "@skillsetu/content";
import { accuracyPercent, type LessonKind } from "./gamification";
import { answerReady, gradeExercise, type GradeResult } from "./grade";

export type LessonAnswer = number | string | string[];

export interface LessonSession {
  id: string;
  kind: LessonKind;
  lessonId: string | null;
  title: string;
  repeat: boolean;
  queue: Exercise[];
  total: number;
  correct: number;
  firstWrong: string[];
  answer: LessonAnswer | null;
  checked: boolean;
  lastOk: boolean | null;
  lastGrade: GradeResult | null;
  tries: Record<string, number>;
  shuffled: string[] | null;
  startedAt: number;
}

export interface PublicExercise {
  id: string;
  type: Exercise["type"];
  prompt: string;
  options?: string[];
  before?: string;
  after?: string;
  chips?: string[];
  slotCount?: number;
  bank?: string[];
  hotspots?: Record<string, string>;
  keywords?: string[];
  max?: number;
  domain?: string;
  brand?: string;
  desc?: string;
  keyword?: string;
  url?: string;
  retry: boolean;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const swap = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = swap;
  }
  return copy;
}

export function shuffledDistinct(items: string[], rng: () => number = Math.random): string[] {
  if (items.length < 2) return items.slice();
  let next: string[] = items.slice();
  for (let guard = 0; guard < 8; guard++) {
    next = shuffle(items, rng);
    if (next.join("|") !== items.join("|")) return next;
  }
  return next;
}

export function toPublicExercise(ex: Exercise, shuffled: string[] | null, retry: boolean): PublicExercise {
  const base: PublicExercise = {
    id: ex.id,
    type: ex.type,
    prompt: ex.prompt,
    retry,
  };
  if (ex.type === "mcq") base.options = ex.options;
  if (ex.type === "fill") {
    base.before = ex.before;
    base.after = ex.after;
    base.chips = ex.chips;
  }
  if (ex.type === "order") {
    base.slotCount = ex.items?.length ?? 0;
    base.bank = shuffled ?? shuffledDistinct(ex.items ?? []);
  }
  if (ex.type === "spot") base.hotspots = ex.hotspots;
  if (ex.type === "headline") {
    base.keywords = ex.keywords;
    base.max = ex.max;
    base.domain = ex.domain;
    base.brand = ex.brand;
    base.desc = ex.desc;
  }
  if (ex.type === "meta") {
    base.keyword = ex.keyword;
    base.url = ex.url;
    base.brand = ex.brand;
    base.desc = ex.desc;
  }
  return base;
}

let sessionCounter = 0;

export function createSession(input: {
  kind: LessonKind;
  exercises: Exercise[];
  title: string;
  lessonId?: string | null;
  repeat?: boolean;
  now?: number;
  rng?: () => number;
  id?: string;
}): LessonSession {
  sessionCounter += 1;
  const session: LessonSession = {
    id: input.id ?? `lsn_${sessionCounter.toString(36)}`,
    kind: input.kind,
    lessonId: input.lessonId ?? null,
    title: input.title,
    repeat: input.repeat ?? false,
    queue: input.exercises.map((exercise) => ({ ...exercise })),
    total: input.exercises.length,
    correct: 0,
    firstWrong: [],
    answer: null,
    checked: false,
    lastOk: null,
    lastGrade: null,
    tries: {},
    shuffled: null,
    startedAt: input.now ?? Date.now(),
  };
  return prepareCurrent(session, input.rng ?? Math.random);
}

function prepareCurrent(session: LessonSession, rng: () => number): LessonSession {
  const current = session.queue[0];
  if (!current) return { ...session, shuffled: null, answer: null, checked: false };
  const shuffled = current.type === "order" ? shuffledDistinct(current.items ?? [], rng) : null;
  return { ...session, shuffled, answer: current.type === "order" ? [] : null, checked: false, lastGrade: null };
}

export function currentExercise(session: LessonSession): Exercise | null {
  return session.queue[0] ?? null;
}

export function withAnswer(session: LessonSession, answer: LessonAnswer | null): LessonSession {
  if (session.checked) return session;
  return { ...session, answer };
}

export function canCheck(session: LessonSession): boolean {
  const current = currentExercise(session);
  if (!current || session.checked) return false;
  return answerReady(current, session.answer);
}

export interface CheckOutcome {
  session: LessonSession;
  grade: GradeResult;
  explain: string;
  exerciseId: string;
}

export function checkSession(session: LessonSession): CheckOutcome {
  const current = currentExercise(session);
  if (!current || !canCheck(session)) {
    throw new Error("Answer is not ready to check");
  }
  const grade = gradeExercise(current, session.answer);
  const firstWrong = new Set(session.firstWrong);
  const tries = { ...session.tries };
  let correct = session.correct;
  if (grade.ok) correct += 1;
  else {
    firstWrong.add(current.id);
    tries[current.id] = (tries[current.id] ?? 0) + 1;
  }
  return {
    exerciseId: current.id,
    explain: current.explain,
    grade,
    session: { ...session, checked: true, lastOk: grade.ok, lastGrade: grade, correct, firstWrong: [...firstWrong], tries },
  };
}

export function continueSession(session: LessonSession, rng: () => number = Math.random): { session: LessonSession; done: boolean } {
  if (!session.checked) throw new Error("Check the answer before continuing");
  const [current, ...rest] = session.queue;
  if (!current) return { session, done: true };
  const queue = session.lastOk ? rest : [...rest, current];
  if (queue.length === 0) {
    return { session: { ...session, queue: [] }, done: true };
  }
  return { session: prepareCurrent({ ...session, queue }, rng), done: false };
}

export function sessionAccuracy(session: LessonSession): number {
  return accuracyPercent(session.total, session.firstWrong.length);
}

export function sessionSeconds(session: LessonSession, now = Date.now()): number {
  return Math.max(0, Math.round((now - session.startedAt) / 1000));
}

export interface SubmittedAttempt {
  exerciseId: string;
  answer: LessonAnswer;
}

export type ReplayResult =
  | { ok: true; session: LessonSession; done: boolean; grades: { exerciseId: string; ok: boolean }[] }
  | { ok: false; error: string };

/**
 * Replays a device attempt log against the authoritative exercise list.
 * A log that skips ahead, repeats the wrong exercise, or adds answers after the lesson ends is rejected.
 * Correctness comes from grading the submitted answers, never from a client-supplied score.
 */
export function replayAttempts(input: {
  kind: LessonKind;
  exercises: Exercise[];
  title: string;
  lessonId?: string | null;
  repeat?: boolean;
  attempts: SubmittedAttempt[];
  now?: number;
  rng?: () => number;
}): ReplayResult {
  if (!input.attempts.length) return { ok: false, error: "No answers to grade" };
  if (!input.exercises.length) return { ok: false, error: "Lesson not found" };
  const rng = input.rng ?? Math.random;
  let session = createSession({
    kind: input.kind,
    exercises: input.exercises,
    title: input.title,
    lessonId: input.lessonId,
    repeat: input.repeat,
    now: input.now,
    rng,
  });
  const grades: { exerciseId: string; ok: boolean }[] = [];
  for (let index = 0; index < input.attempts.length; index++) {
    const attempt = input.attempts[index]!;
    const current = currentExercise(session);
    if (!current) return { ok: false, error: "That attempt log has extra answers" };
    if (current.id !== attempt.exerciseId) return { ok: false, error: "That attempt log doesn't match this lesson" };
    let outcome: CheckOutcome;
    try {
      outcome = checkSession(withAnswer(session, attempt.answer));
    } catch {
      return { ok: false, error: "An answer was not ready to grade" };
    }
    grades.push({ exerciseId: outcome.exerciseId, ok: outcome.grade.ok });
    const advanced = continueSession(outcome.session, rng);
    session = advanced.session;
    if (advanced.done && index < input.attempts.length - 1) {
      return { ok: false, error: "That attempt log has extra answers" };
    }
  }
  return { ok: true, session, done: session.queue.length === 0, grades };
}
