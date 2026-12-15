import { describe, expect, it } from "vitest";
import { buildLesson, dailyChallengeExercises, exerciseById, listLessons, pack } from "@skillsetu/content";
import {
  applyActivityStreak,
  awardLessonXp,
  checkSession,
  continueSession,
  createSession,
  currentExercise,
  evaluateBadges,
  gradeExercise,
  heartsAfterMistake,
  heartsAfterReview,
  istDate,
  leagueZone,
  rankLeague,
  reconcileStreak,
  refillHeartsOverTime,
  replayAttempts,
  scoreBrief,
  sessionAccuracy,
  shiftIsoDate,
  toPublicExercise,
  weekKey,
  withAnswer,
  writingMeter,
  writingRules,
  MAX_HEARTS,
} from "./index";

const ctr = () => exerciseById("f-ctr")!;
const fill = () => exerciseById("f-conv")!;
const order = () => exerciseById("f-aida")!;
const spot = () => exerciseById("f-spot")!;
const headline = () => exerciseById("f-headline")!;
const meta = () => exerciseById("f-meta")!;

describe("content pack", () => {
  it("ships the digital marketing seed from the prototype", () => {
    expect(pack.version).toBe("1.0.0");
    expect(pack.units).toHaveLength(6);
    expect(listLessons()).toHaveLength(26);
    expect(buildLesson(0, 0).map((exercise) => exercise.type)).toEqual([
      "mcq",
      "fill",
      "order",
      "spot",
      "headline",
      "meta",
    ]);
    expect(buildLesson(0, 1).map((exercise) => exercise.id)).toEqual(["b2", "b3", "b4", "b5", "b6"]);
    expect(buildLesson(1, 0)[0]?.id).toBe("s1");
  });

  it("picks a stable daily challenge", () => {
    const first = dailyChallengeExercises(20_000);
    const again = dailyChallengeExercises(20_000);
    expect(first).toHaveLength(3);
    expect(first.every((exercise) => exercise.type === "mcq")).toBe(true);
    expect(again.map((exercise) => exercise.id)).toEqual(first.map((exercise) => exercise.id));
  });
});

describe("grading", () => {
  it("grades multiple choice, fill, order and spot-the-mistake", () => {
    expect(gradeExercise(ctr(), 0).ok).toBe(true);
    expect(gradeExercise(ctr(), 2).ok).toBe(false);
    expect(gradeExercise(ctr(), 2).right).toBe("Click-Through Rate");
    expect(gradeExercise(fill(), "conversion rate").ok).toBe(true);
    expect(gradeExercise(fill(), "bounce rate").ok).toBe(false);
    expect(gradeExercise(order(), ["Awareness", "Interest", "Desire", "Action"]).ok).toBe(true);
    expect(gradeExercise(order(), ["Action", "Desire", "Interest", "Awareness"]).ok).toBe(false);
    expect(gradeExercise(spot(), "caption").ok).toBe(true);
    expect(gradeExercise(spot(), "photo").right).toMatch(/link/i);
  });

  it("enforces the 30-character Google Ads headline rules", () => {
    const good = "Digital Marketing Course";
    expect(writingRules(headline(), good).filter((rule) => rule.req && !rule.ok)).toEqual([]);
    expect(gradeExercise(headline(), good).ok).toBe(true);
    expect(gradeExercise(headline(), "Digital Marketing Course!").ok).toBe(false);
    expect(gradeExercise(headline(), "FREE CAKES TODAY").ok).toBe(false);
    expect(gradeExercise(headline(), "SEO").ok).toBe(false);
    expect(writingRules(headline(), "SEO Course Chennai").every((rule) => !rule.req || rule.ok)).toBe(true);
    const meter = writingMeter(headline(), "This headline is definitely longer than thirty characters");
    expect(meter.tone).toBe("bad");
    expect(meter.length).toBeGreaterThan(30);
  });

  it("checks SEO title length, keyword placement and brand bonus", () => {
    const good = "Digital Marketing Course in Chennai | SES Academy";
    const rules = writingRules(meta(), good);
    expect(rules.find((rule) => rule.txt.startsWith("Between"))?.ok).toBe(true);
    expect(rules.find((rule) => rule.txt.startsWith("Includes"))?.ok).toBe(true);
    expect(rules.find((rule) => rule.txt.startsWith("Bonus: includes brand"))?.ok).toBe(true);
    expect(gradeExercise(meta(), good).ok).toBe(true);
    expect(gradeExercise(meta(), "Short title").ok).toBe(false);
    expect(gradeExercise(meta(), "A lovely page about baking cakes in the city").ok).toBe(false);
    const cut = writingMeter(meta(), "x".repeat(70));
    expect(cut.tone).toBe("bad");
    expect(cut.preview.endsWith("…")).toBe(true);
  });
});

describe("lesson session", () => {
  it("requeues a miss and finishes only after it is corrected", () => {
    const rng = () => 0.5;
    let session = createSession({
      kind: "lesson",
      title: "Quick Start",
      lessonId: "0-0",
      exercises: [ctr(), fill()],
      rng,
    });
    const visible = toPublicExercise(session.queue[0]!, session.shuffled, false);
    expect(visible).not.toHaveProperty("answer");
    expect(visible).not.toHaveProperty("explain");
    expect(JSON.stringify(visible)).not.toContain("impressions");
    session = { ...session, answer: 1 };
    const wrong = checkSession(session);
    expect(wrong.grade.ok).toBe(false);
    expect(wrong.session.correct).toBe(0);
    const continued = continueSession(wrong.session, rng);
    expect(continued.done).toBe(false);
    expect(continued.session.queue[0]?.id).toBe("f-conv");
    session = { ...continued.session, answer: "conversion rate" };
    const right = checkSession(session);
    const after = continueSession(right.session, rng);
    expect(after.session.queue[0]?.id).toBe("f-ctr");
    session = { ...after.session, answer: 0 };
    const fixed = checkSession(session);
    const done = continueSession(fixed.session, rng);
    expect(done.done).toBe(true);
    expect(sessionAccuracy(fixed.session)).toBe(50);
  });

  it("hides the canonical order and still grades the learner sequence", () => {
    const session = createSession({
      kind: "lesson",
      title: "Funnel",
      exercises: [order()],
      rng: () => 0.2,
    });
    expect(session.shuffled?.join("|")).not.toBe(order().items?.join("|"));
    const publicExercise = toPublicExercise(order(), session.shuffled, false);
    expect(publicExercise.bank?.join("|")).toBe(session.shuffled?.join("|"));
    expect(publicExercise.slotCount).toBe(4);
  });
});

describe("streaks, hearts and XP", () => {
  it("uses the India calendar", () => {
    const utcEvening = new Date("2026-10-09T20:30:00Z");
    expect(istDate(utcEvening)).toBe("2026-10-10");
    expect(shiftIsoDate("2026-10-10", -1)).toBe("2026-10-09");
    expect(weekKey("2026-10-11")).toBe("2026-10-05");
    expect(weekKey("2026-10-12")).toBe("2026-10-12");
  });

  it("extends a streak only on a new active day", () => {
    const missed = reconcileStreak({ streak: 4, lastActive: "2026-10-01" }, "2026-10-09");
    expect(missed.streak).toBe(0);
    const first = applyActivityStreak(missed, "2026-10-09");
    expect(first).toMatchObject({ streak: 1, extended: true, lastActive: "2026-10-09" });
    const sameDay = applyActivityStreak(first, "2026-10-09");
    expect(sameDay.extended).toBe(false);
    expect(sameDay.streak).toBe(1);
    const next = applyActivityStreak(sameDay, "2026-10-10");
    expect(next).toMatchObject({ streak: 2, extended: true });
  });

  it("spends hearts on lessons, never on review, and refills over time for free", () => {
    expect(heartsAfterMistake(5, "lesson")).toBe(4);
    expect(heartsAfterMistake(0, "lesson")).toBe(0);
    expect(heartsAfterMistake(1, "review")).toBe(1);
    expect(heartsAfterReview(4)).toBe(5);
    expect(heartsAfterReview(5)).toBe(MAX_HEARTS);
    const later = refillHeartsOverTime(2, 0, 4 * 2 * 60 * 60 * 1000);
    expect(later.hearts).toBe(4);
    const capped = refillHeartsOverTime(4, 0, 100 * 60 * 60 * 1000);
    expect(capped.hearts).toBe(5);
  });

  it("awards prototype XP and diminishes farmed replays", () => {
    expect(awardLessonXp({ kind: "lesson", repeat: false, accuracy: 80, replaysAlreadyToday: 0 }).xp).toBe(10);
    expect(awardLessonXp({ kind: "lesson", repeat: false, accuracy: 100, replaysAlreadyToday: 0 })).toMatchObject({
      xp: 15,
      perfect: true,
    });
    expect(awardLessonXp({ kind: "lesson", repeat: true, accuracy: 100, replaysAlreadyToday: 1 }).xp).toBe(10);
    expect(awardLessonXp({ kind: "challenge", repeat: false, accuracy: 60, replaysAlreadyToday: 0 }).xp).toBe(15);
    expect(awardLessonXp({ kind: "review", repeat: false, accuracy: 100, replaysAlreadyToday: 0 }).xp).toBe(10);
    expect(awardLessonXp({ kind: "lesson", repeat: true, accuracy: 100, replaysAlreadyToday: 3 })).toMatchObject({
      xp: 1,
      diminished: true,
    });
  });
});

describe("badges, briefs and leagues", () => {
  it("unlocks badges from real practice", () => {
    const badges = evaluateBadges({
      completedCount: 1,
      streak: 3,
      perfectCount: 0,
      xp: 40,
      unit1Done: false,
      briefs: 1,
    });
    expect(badges.filter((badge) => badge.earned).map((badge) => badge.id)).toEqual(["first", "fire", "client"]);
  });

  it("scores the Chennai Bakes brief out of 100", () => {
    const strong = scoreBrief({
      objective: "smart",
      audience: "Parents aged 25-40 in T. Nagar and Adyar planning birthdays",
      mix: ["Reels", "Stories with polls", "Festival specials"],
      ideas: ["Reel: 60-second cake decorating time-lapse", "Carousel of weekend cake menu", "Story poll: eggless flavour"],
      split: 70,
      kpi: ["Reach", "DM enquiries", "Weekend orders"],
    });
    expect(strong.score).toBe(100);
    const weak = scoreBrief({
      objective: "likes",
      audience: "people",
      mix: [],
      ideas: [],
      split: 100,
      kpi: ["Follower count"],
    });
    expect(weak.score).toBeLessThan(40);
  });

  it("ranks the learner and marks promotion and demotion zones", () => {
    const ranked = rankLeague([
      { name: "You", xp: 10, color: "#0E7490", me: true },
      { name: "Aarav", xp: 40, color: "#FF9600" },
      { name: "Diya", xp: 10, color: "#1CB0F6" },
    ]);
    expect(ranked.map((row) => row.name)).toEqual(["Aarav", "You", "Diya"]);
    expect(leagueZone(0, 15)).toBe("promotion");
    expect(leagueZone(6, 15)).toBe("safe");
    expect(leagueZone(13, 15)).toBe("demotion");
  });
});

function answerFor(exercise: ReturnType<typeof exerciseById>, wrong = false): number | string | string[] {
  if (!exercise) throw new Error("missing exercise");
  if (exercise.type === "mcq") return wrong ? (Number(exercise.answer) === 0 ? 1 : 0) : Number(exercise.answer);
  if (exercise.type === "fill") return wrong ? "__nope__" : String(exercise.answer);
  if (exercise.type === "order") return wrong ? [...(exercise.items ?? [])].reverse() : (exercise.items ?? []);
  if (exercise.type === "spot") return wrong ? "headline" : String(exercise.correct);
  return wrong ? "NO" : String(exercise.example);
}

function playLog(missFirst = false) {
  const exercises = buildLesson(0, 0);
  let session = createSession({ kind: "lesson", exercises, title: "Quick Start: Core Skills", lessonId: "0-0" });
  const attempts: { exerciseId: string; answer: number | string | string[] }[] = [];
  let guard = 0;
  while (session.queue.length && guard < 20) {
    guard += 1;
    const exercise = currentExercise(session)!;
    const answer = answerFor(exercise, missFirst && attempts.length === 0);
    attempts.push({ exerciseId: exercise.id, answer });
    const outcome = checkSession(withAnswer(session, answer));
    const advanced = continueSession(outcome.session);
    session = advanced.session;
    if (advanced.done) break;
  }
  return attempts;
}

describe("end-of-lesson regrade", () => {
  it("grades a check on the device in well under 100ms", () => {
    const session = withAnswer(
      createSession({ kind: "lesson", exercises: buildLesson(0, 0), title: "Quick Start", lessonId: "0-0" }),
      0,
    );
    const start = performance.now();
    const rounds = 200;
    for (let i = 0; i < rounds; i++) checkSession(session);
    const each = (performance.now() - start) / rounds;
    expect(each).toBeLessThan(20);
  });

  it("regrades a full attempt log and rejects a tampered one", () => {
    const exercises = buildLesson(0, 0);
    const perfect = replayAttempts({
      kind: "lesson",
      exercises,
      title: "Quick Start: Core Skills",
      lessonId: "0-0",
      attempts: playLog(false),
    });
    expect(perfect.ok).toBe(true);
    if (!perfect.ok) return;
    expect(perfect.done).toBe(true);
    expect(perfect.grades.every((grade) => grade.ok)).toBe(true);
    expect(perfect.session.firstWrong).toEqual([]);

    const missed = replayAttempts({
      kind: "lesson",
      exercises,
      title: "Quick Start: Core Skills",
      lessonId: "0-0",
      attempts: playLog(true),
    });
    expect(missed.ok).toBe(true);
    if (!missed.ok) return;
    expect(missed.done).toBe(true);
    expect(missed.grades[0]?.ok).toBe(false);
    expect(missed.session.firstWrong).toContain("f-ctr");

    const skipped = replayAttempts({
      kind: "lesson",
      exercises,
      title: "Quick Start: Core Skills",
      lessonId: "0-0",
      attempts: [{ exerciseId: "f-conv", answer: "conversion rate" }],
    });
    expect(skipped).toEqual({ ok: false, error: "That attempt log doesn't match this lesson" });

    const extra = replayAttempts({
      kind: "lesson",
      exercises,
      title: "Quick Start: Core Skills",
      lessonId: "0-0",
      attempts: [...playLog(false), { exerciseId: "f-ctr", answer: 0 }],
    });
    expect(extra.ok).toBe(false);
  });
});
