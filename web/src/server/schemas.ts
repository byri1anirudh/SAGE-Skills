import { z } from "zod";

const dailyMinutes = z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]);

export const registerSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(120),
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
  name: z.string().trim().max(24, "Name must be at most 24 characters").optional(),
  goal: z.string().trim().max(40).optional(),
  dailyGoalMin: dailyMinutes.optional(),
  ageConfirmed: z
    .boolean()
    .refine((value) => value === true, "Confirm you are 13 or older, or have a guardian's permission"),
  client: z.enum(["web", "mobile"]).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(120),
  password: z.string().min(1, "Enter your password").max(72),
  client: z.enum(["web", "mobile"]).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(200).optional(),
});

export const profileSchema = z.object({
  name: z.string().trim().max(24).optional(),
  goal: z.string().trim().max(40).optional(),
  dailyGoalMin: dailyMinutes.optional(),
  sound: z.boolean().optional(),
});

export const sessionSchema = z.object({
  kind: z.enum(["lesson", "challenge", "review", "drill"]),
  lessonId: z.string().max(40).nullable().optional(),
  drillType: z.enum(["mcq", "fill", "order", "spot", "headline", "meta"]).nullable().optional(),
});

export const briefSchema = z.object({
  objective: z.string().max(20).optional(),
  audience: z.string().max(400),
  mix: z.array(z.string().max(80)).max(8),
  ideas: z.array(z.string().max(180)).max(6),
  split: z.number().min(0).max(100),
  kpi: z.array(z.string().max(80)).max(8),
});

const attemptAnswer = z.union([z.number().int().min(0).max(20), z.string().max(200), z.array(z.string().max(80)).max(8)]);

export const answerSchema = z.object({
  answer: attemptAnswer,
});

export const finishSchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/, "Invalid lesson id"),
  kind: z.enum(["lesson", "challenge", "review", "drill"]),
  lessonId: z.string().max(40).nullable().optional(),
  drillType: z.enum(["mcq", "fill", "order", "spot", "headline", "meta"]).nullable().optional(),
  startedAt: z.number().int().positive().optional(),
  refillAt: z.number().int().min(0).max(40).nullable().optional(),
  attempts: z
    .array(
      z.object({
        exerciseId: z.string().min(1).max(40),
        answer: attemptAnswer,
      }),
    )
    .min(1)
    .max(40),
});
