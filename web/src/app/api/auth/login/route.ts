import { NextResponse } from "next/server";
import { REFRESH_COOKIE, issueRefreshToken, refreshCookieOptions, signAccessToken, verifyPassword } from "@/server/auth";
import { prisma } from "@/server/db";
import { error, json, limit, parseBody } from "@/server/http";
import { publicUser, refreshClocks } from "@/server/progress";
import { loginSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "auth", 10);
  if (blocked) return blocked;
  const body = await parseBody(request, loginSchema);
  if (body instanceof NextResponse) return body;
  const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
  const valid = user ? await verifyPassword(body.password, user.passwordHash) : false;
  if (!user || !valid) return error("Email or password is incorrect", 401);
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
