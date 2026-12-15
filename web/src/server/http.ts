import { NextResponse } from "next/server";
import type { User } from "@prisma/client";
import type { z } from "zod";
import { readAccessToken } from "./auth";
import { prisma } from "./db";
import { clientKey, rateLimit } from "./rate-limit";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status: number) {
  return json({ error: message }, status);
}

export function asFailure(value: object): { error: string; status: number } | null {
  if (!("error" in value) || !("status" in value)) return null;
  const message = value.error;
  const status = value.status;
  if (typeof message !== "string" || typeof status !== "number") return null;
  return { error: message, status };
}

export async function parseBody<S extends z.ZodTypeAny>(request: Request, schema: S): Promise<z.infer<S> | NextResponse> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return error("Invalid JSON", 400);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  return parsed.data;
}

export function limit(request: Request, bucket: string, max: number, windowMs = 60_000) {
  if (!rateLimit(clientKey(request, bucket), max, windowMs)) return error("Too many requests", 429);
  return null;
}

export async function requireUser(
  request: Request,
): Promise<{ user: User; response: null } | { user: null; response: NextResponse }> {
  const session = await readAccessToken(request.headers.get("authorization"));
  if (!session) return { user: null, response: error("Sign in required", 401) };
  const user = await prisma.user.findUnique({ where: { id: session.id } });
  if (!user) return { user: null, response: error("Sign in required", 401) };
  return { user, response: null };
}
