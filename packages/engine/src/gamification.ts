export const MAX_HEARTS = 5;
export const HEART_REFILL_MS = 4 * 60 * 60 * 1000;
export const BRIEF_XP = 50;

export type LessonKind = "lesson" | "challenge" | "review" | "drill";

export interface StreakState {
  streak: number;
  lastActive: string | null;
}

export interface StreakUpdate extends StreakState {
  extended: boolean;
}

/** YYYY-MM-DD in Asia/Kolkata. The server clock decides, not the device. */
export function istDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function shiftIsoDate(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  utc.setUTCDate(utc.getUTCDate() + days);
  return utc.toISOString().slice(0, 10);
}

/** Monday of the ISO week containing this calendar date. Weekly XP resets on this key. */
export function weekKey(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const utc = new Date(Date.UTC(year!, (month ?? 1) - 1, day ?? 1));
  const weekday = utc.getUTCDay();
  const delta = weekday === 0 ? -6 : 1 - weekday;
  utc.setUTCDate(utc.getUTCDate() + delta);
  return utc.toISOString().slice(0, 10);
}

/** Opening the app after a missed day shows a broken streak before the next lesson repairs it to 1. */
export function reconcileStreak(state: StreakState, today: string): StreakState {
  if (!state.lastActive) return { streak: 0, lastActive: null };
  if (state.lastActive === today || state.lastActive === shiftIsoDate(today, -1)) return state;
  return { streak: 0, lastActive: state.lastActive };
}

export function applyActivityStreak(state: StreakState, today: string): StreakUpdate {
  if (state.lastActive === today) return { streak: state.streak, lastActive: today, extended: false };
  const extendedFromYesterday = state.lastActive === shiftIsoDate(today, -1);
  const streak = extendedFromYesterday ? state.streak + 1 : 1;
  return { streak, lastActive: today, extended: true };
}

export function heartsCostApplies(kind: LessonKind): boolean {
  return kind === "lesson" || kind === "challenge";
}

export function heartsAfterMistake(hearts: number, kind: LessonKind): number {
  if (!heartsCostApplies(kind)) return hearts;
  return Math.max(0, hearts - 1);
}

export function heartsAfterReview(hearts: number): number {
  return Math.min(MAX_HEARTS, hearts + 1);
}

export function refillHearts(): number {
  return MAX_HEARTS;
}

export function refillHeartsOverTime(
  hearts: number,
  updatedAtMs: number,
  nowMs: number,
): { hearts: number; updatedAtMs: number } {
  if (hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, updatedAtMs: nowMs };
  const gained = Math.floor((nowMs - updatedAtMs) / HEART_REFILL_MS);
  if (gained <= 0) return { hearts, updatedAtMs };
  const next = Math.min(MAX_HEARTS, hearts + gained);
  return { hearts: next, updatedAtMs: updatedAtMs + (next - hearts) * HEART_REFILL_MS };
}

export interface XpAwardInput {
  kind: LessonKind;
  repeat: boolean;
  accuracy: number;
  replaysAlreadyToday: number;
}

export interface XpAward {
  xp: number;
  perfect: boolean;
  diminished: boolean;
}

/**
 * First lesson 10 XP, replay 5, challenge 15, review/drill 5, perfect +5.
 * A lesson replayed 3 or more times the same day awards 1 XP so the ledger cannot be farmed.
 */
export function awardLessonXp(input: XpAwardInput): XpAward {
  const perfect = input.accuracy === 100;
  let base = 5;
  if (input.kind === "lesson") base = input.repeat ? 5 : 10;
  else if (input.kind === "challenge") base = 15;
  const diminished = input.kind === "lesson" && input.repeat && input.replaysAlreadyToday >= 3;
  if (diminished) return { xp: 1, perfect, diminished: true };
  return { xp: base + (perfect ? 5 : 0), perfect, diminished: false };
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  emoji: string;
  earned: boolean;
}

export function evaluateBadges(input: {
  completedCount: number;
  streak: number;
  perfectCount: number;
  xp: number;
  unit1Done: boolean;
  briefs: number;
}): Badge[] {
  return [
    { id: "first", name: "First Steps", description: "Finish 1 lesson", emoji: "🚀", earned: input.completedCount >= 1 },
    { id: "fire", name: "On Fire", description: "3-day streak", emoji: "🔥", earned: input.streak >= 3 },
    { id: "perfect", name: "Perfectionist", description: "1 perfect lesson", emoji: "🎯", earned: input.perfectCount >= 1 },
    { id: "xp100", name: "XP Hunter", description: "Earn 100 XP", emoji: "⚡", earned: input.xp >= 100 },
    { id: "unit1", name: "Basics Boss", description: "Finish Unit 1", emoji: "🏆", earned: input.unit1Done },
    { id: "client", name: "Client Ready", description: "Submit a brief", emoji: "💼", earned: input.briefs >= 1 },
  ];
}

export interface BriefInput {
  objective?: string;
  audience: string;
  mix: string[];
  ideas: string[];
  split: number;
  kpi: string[];
}

export interface BriefFeedback {
  icon: string;
  text: string;
}

export function scoreBrief(input: BriefInput): { score: number; feedback: BriefFeedback[] } {
  let score = 0;
  const feedback: BriefFeedback[] = [];
  if (input.objective === "smart") {
    score += 20;
    feedback.push({ icon: "✅", text: "SMART objective tied to a business result." });
  } else {
    feedback.push({
      icon: "💡",
      text: 'Pick a measurable goal linked to orders — likes or "going viral" aren\'t business results.',
    });
  }
  if (input.audience.trim().length >= 25) {
    score += 15;
    if (/\d|chennai|nagar|adyar|mylapore|velachery|anna|omr|tambaram/i.test(input.audience)) {
      score += 5;
      feedback.push({ icon: "✅", text: "Audience is specific (age/location)." });
    } else {
      feedback.push({ icon: "💡", text: "Add age range and Chennai neighbourhoods to sharpen targeting." });
    }
  } else {
    feedback.push({
      icon: "💡",
      text: "Describe your audience in more detail: age, area, occasion (birthdays, festivals).",
    });
  }
  if (input.mix.length >= 3 && input.mix.includes("Reels")) {
    score += 15;
    feedback.push({ icon: "✅", text: "Good content mix with Reels for reach." });
  } else if (input.mix.length) {
    score += 8;
    feedback.push({ icon: "💡", text: "Use 3+ formats and include Reels — they drive the most reach on Instagram." });
  } else {
    feedback.push({ icon: "💡", text: "Choose a content mix." });
  }
  const ideas = input.ideas.filter((idea) => idea.trim().length >= 8);
  score += ideas.length * 5;
  feedback.push({
    icon: ideas.length === 3 ? "✅" : "💡",
    text: ideas.length === 3 ? "Three clear post ideas." : `Add ${3 - ideas.length} more post idea(s) (at least a short sentence each).`,
  });
  if (input.split >= 10 && input.split <= 90) {
    score += 10;
    feedback.push({ icon: "✅", text: "Balanced budget across ads and collaborations." });
  } else {
    score += 5;
    feedback.push({ icon: "💡", text: "Putting 100% in one place is risky — test both paid boosts and local creators." });
  }
  const businessKpi = input.kpi.some((item) => item === "Weekend orders" || item === "DM enquiries");
  if (businessKpi) score += 10;
  if (input.kpi.length >= 3) score += 10;
  feedback.push({
    icon: businessKpi ? "✅" : "💡",
    text: businessKpi
      ? "You track business KPIs (orders/enquiries), not just vanity metrics."
      : "Track orders or DM enquiries — follower count alone is a vanity metric.",
  });
  return { score: Math.min(100, score), feedback };
}

export interface LeagueRow {
  name: string;
  xp: number;
  color: string;
  me?: boolean;
}

export function rankLeague(rows: LeagueRow[]): LeagueRow[] {
  return [...rows].sort((a, b) => b.xp - a.xp || (a.me ? -1 : b.me ? 1 : 0));
}

export function leagueZone(index: number, length: number): "promotion" | "demotion" | "safe" {
  if (index < 5) return "promotion";
  if (index >= length - 3) return "demotion";
  return "safe";
}

export function accuracyPercent(total: number, firstWrongCount: number): number {
  if (total <= 0) return 0;
  return Math.round(((total - firstWrongCount) / total) * 100);
}
