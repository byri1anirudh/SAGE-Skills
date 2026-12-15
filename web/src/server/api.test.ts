import { buildLesson, exerciseById, type Exercise } from "@skillsetu/content";
import { checkSession, continueSession, createSession, currentExercise, withAnswer } from "@skillsetu/engine";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { GET as leaderboard } from "@/app/api/leaderboard/route";
import { POST as open } from "@/app/api/sessions/route";
import { POST as finish } from "@/app/api/sessions/finish/route";
import { POST as check } from "@/app/api/sessions/[id]/check/route";
import { POST as nextStep } from "@/app/api/sessions/[id]/continue/route";
import { REFRESH_COOKIE } from "@/server/auth";
import { prisma } from "@/server/db";
import { resetRateLimits } from "@/server/rate-limit";

function correctAnswer(exercise: Exercise): number | string | string[] {
  if (exercise.type === "mcq") return Number(exercise.answer);
  if (exercise.type === "fill") return String(exercise.answer);
  if (exercise.type === "order") return exercise.items ?? [];
  if (exercise.type === "spot") return String(exercise.correct);
  return String(exercise.example);
}

async function read(response: Response) {
  return (await response.json()) as Record<string, unknown>;
}

function cookieHeader(response: Response) {
  const raw = response.headers.get("set-cookie") ?? "";
  const match = raw.match(new RegExp(`${REFRESH_COOKIE}=([^;]+)`));
  return match ? `${REFRESH_COOKIE}=${match[1]}` : "";
}

async function post(handler: (request: Request) => Promise<Response>, body: unknown, extra?: HeadersInit) {
  return handler(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "content-type": "application/json", ...extra },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(async () => {
  resetRateLimits();
  await prisma.xpEvent.deleteMany();
  await prisma.lessonSessionRow.deleteMany();
  await prisma.certificate.deleteMany();
  await prisma.replay.deleteMany();
  await prisma.completion.deleteMany();
  await prisma.mistake.deleteMany();
  await prisma.briefSubmission.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("auth", () => {
  it("registers, rejects a short password, and logs in", async () => {
    const bad = await post(register, {
      email: "asha@example.com",
      password: "short",
      ageConfirmed: true,
    });
    expect(bad.status).toBe(400);

    const created = await post(register, {
      email: "Asha@Example.com",
      password: "LearnFree1!",
      name: "Asha",
      dailyGoalMin: 10,
      ageConfirmed: true,
    });
    expect(created.status).toBe(200);
    const body = await read(created);
    expect(typeof body.accessToken).toBe("string");
    expect(cookieHeader(created)).toContain(REFRESH_COOKIE);
    const user = body.user as { email: string; progress: { name: string; hearts: number } };
    expect(user.email).toBe("asha@example.com");
    expect(user.progress.hearts).toBe(5);

    const wrong = await post(login, { email: "asha@example.com", password: "nope-nope" });
    expect(wrong.status).toBe(401);

    const signed = await post(login, { email: "asha@example.com", password: "LearnFree1!" });
    expect(signed.status).toBe(200);
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const created = await post(register, {
      email: "rotate@example.com",
      password: "LearnFree1!",
      ageConfirmed: true,
    });
    const first = cookieHeader(created);
    const rotated = await refresh(
      new Request("http://localhost/api/auth/refresh", { method: "POST", headers: { cookie: first } }),
    );
    expect(rotated.status).toBe(200);
    const second = cookieHeader(rotated);
    expect(second).not.toBe(first);
    const reused = await refresh(
      new Request("http://localhost/api/auth/refresh", { method: "POST", headers: { cookie: first } }),
    );
    expect(reused.status).toBe(401);
    const after = await refresh(
      new Request("http://localhost/api/auth/refresh", { method: "POST", headers: { cookie: second } }),
    );
    expect(after.status).toBe(401);
  });

  it("rate limits repeated auth attempts", async () => {
    let status = 0;
    for (let i = 0; i < 11; i++) {
      const response = await post(register, { email: "nope", password: "x" });
      status = response.status;
    }
    expect(status).toBe(429);
  });
});

describe("lessons", () => {
  async function token() {
    const created = await post(register, {
      email: "learner@example.com",
      password: "LearnFree1!",
      name: "Asha",
      ageConfirmed: true,
    });
    const body = await read(created);
    return body.accessToken as string;
  }

  async function authed(handler: (request: Request, context: { params: Promise<{ id: string }> }) => Promise<Response>, id: string, body?: unknown, access?: string) {
    return handler(
      new Request("http://localhost/api", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${access}` },
        body: body ? JSON.stringify(body) : undefined,
      }),
      { params: Promise.resolve({ id }) },
    );
  }

  it("scores a lesson on the server: hearts, XP, streak, lock, and replay", async () => {
    const access = await token();
    const locked = await authed(open as never, "", { kind: "lesson", lessonId: "0-2" }, access);
    expect(locked.status).toBe(403);

    const started = await authed(open as never, "", { kind: "lesson", lessonId: "0-0" }, access);
    expect(started.status).toBe(200);
    let session = (await read(started)) as { sessionId: string; exercise: { id: string }; hearts: number };
    expect(session.hearts).toBe(5);

    const wrong = await authed(check, session.sessionId, { answer: 1 }, access);
    expect(wrong.status).toBe(200);
    const missed = (await read(wrong)) as { ok: boolean; hearts: number };
    expect(missed.ok).toBe(false);
    expect(missed.hearts).toBe(4);
    const afterMiss = await authed(nextStep, session.sessionId, undefined, access);
    const moved = (await read(afterMiss)) as { done: boolean; exercise?: { id: string } };
    expect(moved.done).toBe(false);
    session = { ...session, exercise: moved.exercise! };

    const exercises = buildLesson(0, 0);
    let guard = 0;
    let finished: Record<string, unknown> | null = null;
    while (!finished && guard < 20) {
      guard += 1;
      const exercise = exerciseById(session.exercise.id);
      expect(exercise).toBeTruthy();
      const checked = await authed(check, session.sessionId, { answer: correctAnswer(exercise!) }, access);
      expect(checked.status).toBe(200);
      const continued = await authed(nextStep, session.sessionId, undefined, access);
      expect(continued.status).toBe(200);
      const step = (await read(continued)) as { done: boolean; exercise?: { id: string }; progress?: { xp: number; streak: number }; summary?: { xp: number } };
      if (step.done) finished = step;
      else session = { ...session, exercise: step.exercise! };
    }
    expect(finished?.summary).toMatchObject({ xp: 10 });
    expect((finished?.progress as { xp: number; streak: number }).xp).toBe(10);
    expect((finished?.progress as { streak: number }).streak).toBe(1);
    expect(exercises.length).toBe(6);

    const board = await leaderboard(
      new Request("http://localhost/api/leaderboard", { headers: { authorization: `Bearer ${access}` } }),
    );
    const rows = (await read(board)) as { learners: { xp: number; name: string }[] };
    expect(rows.learners.some((row) => row.name === "Asha" && row.xp === 10)).toBe(true);

    const replay = await authed(open as never, "", { kind: "lesson", lessonId: "0-0" }, access);
    expect(replay.status).toBe(200);
    let again = (await read(replay)) as { sessionId: string; exercise: { id: string }; repeat: boolean };
    expect(again.repeat).toBe(true);
    let replayDone: { summary?: { xp: number } } | null = null;
    let steps = 0;
    while (!replayDone && steps < 20) {
      steps += 1;
      const exercise = exerciseById(again.exercise.id)!;
      await authed(check, again.sessionId, { answer: correctAnswer(exercise) }, access);
      const continued = await authed(nextStep, again.sessionId, undefined, access);
      const step = (await read(continued)) as { done: boolean; exercise?: { id: string }; summary?: { xp: number } };
      if (step.done) replayDone = step;
      else again = { ...again, exercise: step.exercise! };
    }
    expect(replayDone?.summary?.xp).toBe(10);
  });

  it("regrades a finished lesson once and rejects a tampered log", async () => {
    const access = await token();
    function log(missFirst: boolean) {
      let session = createSession({
        kind: "lesson",
        exercises: buildLesson(0, 0),
        title: "Quick Start: Core Skills",
        lessonId: "0-0",
      });
      const attempts: { exerciseId: string; answer: number | string | string[] }[] = [];
      let guard = 0;
      while (session.queue.length && guard < 20) {
        guard += 1;
        const exercise = currentExercise(session)!;
        const answer = missFirst && attempts.length === 0 ? 1 : correctAnswer(exercise);
        attempts.push({ exerciseId: exercise.id, answer });
        const advanced = continueSession(checkSession(withAnswer(session, answer)).session);
        session = advanced.session;
        if (advanced.done) break;
      }
      return attempts;
    }

    const headers = { authorization: `Bearer ${access}` };
    const first = await post(
      finish,
      { clientId: "fin_test_lesson_one", kind: "lesson", lessonId: "0-0", attempts: log(true) },
      headers,
    );
    expect(first.status).toBe(200);
    const body = (await read(first)) as { summary: { xp: number }; progress: { xp: number; hearts: number; streak: number } };
    expect(body.summary.xp).toBe(10);
    expect(body.progress).toMatchObject({ xp: 10, hearts: 4, streak: 1 });

    const repeat = await post(
      finish,
      { clientId: "fin_test_lesson_one", kind: "lesson", lessonId: "0-0", attempts: log(false) },
      headers,
    );
    const stored = (await read(repeat)) as { progress: { xp: number } };
    expect(stored.progress.xp).toBe(10);

    const tamper = await post(
      finish,
      {
        clientId: "fin_test_lesson_bad",
        kind: "lesson",
        lessonId: "0-0",
        attempts: [{ exerciseId: "f-meta", answer: "Digital Marketing Course in Chennai | SES Academy" }],
      },
      headers,
    );
    expect(tamper.status).toBe(400);
  });
});
