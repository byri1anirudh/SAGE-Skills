import assert from "node:assert/strict";
import { createSession } from "@skillsetu/engine";
import { buildLesson } from "@skillsetu/content";
import { applyOfflineBrief, emptyOffline, finishOfflineLesson, normalizeOffline, sampleLeague } from "./offlineLogic";

const now = new Date("2026-10-09T12:00:00+05:30");
const lesson = buildLesson(0, 0);
const session = createSession({
  kind: "lesson",
  exercises: lesson,
  title: "What is digital marketing?",
  lessonId: "0-0",
  repeat: false,
  now: now.getTime(),
});
session.correct = lesson.length - 1;
session.firstWrong = [lesson[0]!.id];
session.queue = [];

const finished = finishOfflineLesson(emptyOffline("Asha", now), session, now);
assert.equal(finished.summary.xp, 10);
assert.equal(finished.summary.accuracy, Math.round(((lesson.length - 1) / lesson.length) * 100));
assert.equal(finished.summary.streak, 1);
assert.equal(finished.summary.extended, true);
assert.equal(finished.state.user.progress.hearts, 5);
assert.deepEqual(finished.state.user.progress.completed, ["0-0"]);
assert.equal(finished.state.user.progress.xp, 10);

const missed = emptyOffline("Asha", now);
missed.user.progress.hearts = 4;
missed.user.progress.mistakes = [lesson[0]!.id];
const settled = finishOfflineLesson(missed, session, now);
assert.equal(settled.state.user.progress.hearts, 4);
assert.equal(settled.state.user.progress.xp, 10);
assert.deepEqual(settled.state.user.progress.mistakes, [lesson[0]!.id]);

const replay = createSession({
  kind: "lesson",
  exercises: lesson,
  title: "What is digital marketing?",
  lessonId: "0-0",
  repeat: true,
  now: now.getTime(),
});
replay.correct = lesson.length;
replay.firstWrong = [];
replay.queue = [];
const again = finishOfflineLesson(settled.state, replay, now);
assert.equal(again.summary.xp, 10);
assert.equal(again.state.user.progress.perfect, 1);
assert.equal(again.state.user.progress.xp, 20);

const brief = applyOfflineBrief(again.state, 80, now);
assert.equal(brief.first, true);
assert.equal(brief.state.user.progress.xp, again.state.user.progress.xp + 50);
const edit = applyOfflineBrief(brief.state, 90, now);
assert.equal(edit.first, false);
assert.equal(edit.state.user.progress.xp, brief.state.user.progress.xp);
assert.equal(edit.state.user.progress.briefs[0]!.score, 90);

const league = sampleLeague("", 0);
assert.ok(league.every((row) => row.name.includes("(you)") || row.name.endsWith("· Sample")));
assert.equal(league.filter((row) => row.name.includes("(you)")).length, 1);

const stale = normalizeOffline(
  {
    ...settled.state,
    week: "2020-01-06",
    lastActive: "2020-01-01",
    heartsUpdatedAt: now.getTime() - 8 * 60 * 60 * 1000,
    user: { ...settled.state.user, progress: { ...settled.state.user.progress, hearts: 3, weeklyXp: 40, streak: 4 } },
  },
  now,
);
assert.equal(stale.user.progress.weeklyXp, 0);
assert.equal(stale.user.progress.streak, 0);
assert.equal(stale.user.progress.hearts, 5);

console.log("offline logic ok", { xp: settled.summary.xp, accuracy: settled.summary.accuracy, league: league.length });
