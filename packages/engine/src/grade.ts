import type { Exercise } from "@skillsetu/content";

export interface WritingRule {
  ok: boolean;
  txt: string;
  req: boolean;
}

export interface GradeResult {
  ok: boolean;
  right: string;
  writing: boolean;
}

const ACRONYMS = ["SEO", "SEM", "SES", "GA4", "ROI", "CTR", "PPC", "SMM", "CPC", "AI", "B2B", "UTM"];

export function writingRules(ex: Exercise, value: string): WritingRule[] {
  const t = value.trim();
  const low = t.toLowerCase();
  const n = t.length;
  if (ex.type === "headline") {
    const shouty = t.split(/\s+/).some((word) => {
      const letters = word.replace(/[^A-Za-z]/g, "");
      return letters.length >= 4 && letters === letters.toUpperCase() && !ACRONYMS.includes(letters);
    });
    const max = ex.max ?? 30;
    return [
      { ok: n > 0 && n <= max, txt: `${max} characters or fewer`, req: true },
      { ok: t.split(/\s+/).filter(Boolean).length >= 2, txt: "At least 2 words", req: true },
      {
        ok: (ex.keywords ?? []).some((keyword) => low.includes(keyword)),
        txt: `Includes a keyword (e.g. ${(ex.keywords ?? []).slice(0, 2).join(", ")})`,
        req: true,
      },
      { ok: n > 0 && !t.includes("!"), txt: "No exclamation marks (not allowed in headlines)", req: true },
      { ok: n > 0 && !shouty, txt: "No ALL-CAPS shouting", req: true },
    ];
  }
  const keyword = ex.keyword ?? "";
  const kwPos = low.indexOf(keyword);
  const brand = ex.brand ?? "";
  return [
    { ok: n >= 30 && n <= 60, txt: "Between 30 and 60 characters", req: true },
    { ok: kwPos >= 0, txt: `Includes "${keyword}"`, req: true },
    { ok: kwPos >= 0 && kwPos <= n / 2, txt: "Bonus: keyword in the first half", req: false },
    { ok: brand.length > 0 && low.includes(brand.toLowerCase()), txt: `Bonus: includes brand "${brand}"`, req: false },
  ];
}

export type MeterTone = "empty" | "ok" | "warn" | "bad";

export interface WritingMeter {
  length: number;
  max: number;
  label: string;
  tone: MeterTone;
  width: number;
  preview: string;
  rules: WritingRule[];
}

export function writingMeter(ex: Exercise, value: string): WritingMeter {
  const trimmed = value.trim();
  const n = trimmed.length;
  const rules = writingRules(ex, value);
  if (ex.type === "headline") {
    const max = ex.max ?? 30;
    const tone: MeterTone = n === 0 ? "empty" : n > max ? "bad" : n > max - 5 ? "warn" : "ok";
    return {
      length: n,
      max,
      label: "Characters",
      tone,
      width: Math.min(100, (n / max) * 100),
      preview: n ? trimmed : "",
      rules,
    };
  }
  const tone: MeterTone = n === 0 ? "empty" : n > 60 ? "bad" : n < 30 ? "warn" : "ok";
  const label = n === 0 ? "Length" : n < 30 ? "Too short" : n > 60 ? "Will be cut off" : "Great length";
  return {
    length: n,
    max: 60,
    label,
    tone,
    width: Math.min(100, (n / 60) * 100),
    preview: n ? (n > 60 ? `${trimmed.slice(0, 57)}…` : trimmed) : "",
    rules,
  };
}

export function gradeExercise(ex: Exercise, answer: unknown): GradeResult {
  switch (ex.type) {
    case "mcq":
      return {
        ok: answer === ex.answer,
        right: ex.options?.[Number(ex.answer)] ?? "",
        writing: false,
      };
    case "fill":
      return {
        ok: answer === ex.answer,
        right: `${ex.before ?? ""} ${ex.answer ?? ""} ${ex.after ?? ""}`.replace(/\s+/g, " ").trim(),
        writing: false,
      };
    case "order": {
      const given = Array.isArray(answer) ? answer.join("|") : "";
      const expected = (ex.items ?? []).join("|");
      return { ok: given === expected, right: (ex.items ?? []).join(" → "), writing: false };
    }
    case "spot":
      return { ok: answer === ex.correct, right: ex.answerLabel ?? "", writing: false };
    default: {
      const rules = writingRules(ex, String(answer ?? ""));
      const failed = rules.filter((rule) => rule.req && !rule.ok);
      return {
        ok: failed.length === 0,
        right: `Fix: ${failed.map((rule) => rule.txt.toLowerCase()).join("; ")}. Example: “${ex.example ?? ""}”`,
        writing: true,
      };
    }
  }
}

export function answerReady(ex: Exercise, answer: unknown): boolean {
  if (ex.type === "order") return Array.isArray(answer) && answer.length === (ex.items?.length ?? 0);
  if (ex.type === "headline" || ex.type === "meta") return typeof answer === "string" && answer.trim().length > 0;
  if (ex.type === "mcq") return typeof answer === "number";
  if (typeof answer === "string") return answer.length > 0;
  return false;
}
