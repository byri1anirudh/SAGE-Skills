import { NextResponse } from "next/server";
import { istDate, weekKey } from "@skillsetu/engine";
import { REFRESH_COOKIE, hashPassword, issueRefreshToken, refreshCookieOptions, signAccessToken } from "@/server/auth";
import { prisma } from "@/server/db";
import { error, json, limit, parseBody } from "@/server/http";
import { publicUser, refreshClocks } from "@/server/progress";
import { registerSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "auth", 10);
  if (blocked) return blocked;
  const body = await parseBody(request, registerSchema);
  if (body instanceof NextResponse) return body;
  const email = body.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return error("An account with that email already exists", 409);
  const today = istDate();
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(body.password),
      name: body.name?.trim() ?? "",
      goal: body.goal ?? "",
      dailyGoalMin: body.dailyGoalMin ?? 10,
      ageConfirmed: true,
      weekKey: weekKey(today),
      dailyDate: today,
    },
  });
  const accessToken = await signAccessToken(user);
  const refreshToken = await issueRefreshToken(user.id);
  const full = await refreshClocks(user.id);
  const response = json({
    accessToken,
    user: full ? publicUser(full) : null,
    ...(body.client === "mobile" ? { refreshToken } : {}),
  });
  response.cookies.set(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
  return response;
}
