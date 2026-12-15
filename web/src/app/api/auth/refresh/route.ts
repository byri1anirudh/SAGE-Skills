import { REFRESH_COOKIE, readCookie, refreshCookieOptions, rotateRefreshToken, signAccessToken } from "@/server/auth";
import { error, json, limit } from "@/server/http";
import { refreshSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "auth", 20);
  if (blocked) return blocked;
  const fromCookie = readCookie(request, REFRESH_COOKIE);
  let fromBody: string | undefined;
  if (!fromCookie) {
    const raw = await request.text();
    if (!raw.trim()) return error("Sign in required", 401);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return error("Invalid JSON", 400);
    }
    const parsed = refreshSchema.safeParse(parsedJson);
    if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    fromBody = parsed.data.refreshToken;
  }
  const token = fromCookie || fromBody;
  if (!token) return error("Sign in required", 401);
  const rotated = await rotateRefreshToken(token);
  if (!rotated) {
    const response = error("Sign in required", 401);
    response.cookies.set(REFRESH_COOKIE, "", { ...refreshCookieOptions(), maxAge: 0 });
    return response;
  }
  const accessToken = await signAccessToken(rotated.user);
  const response = json({
    accessToken,
    ...(fromBody ? { refreshToken: rotated.refreshToken } : {}),
  });
  response.cookies.set(REFRESH_COOKIE, rotated.refreshToken, refreshCookieOptions());
  return response;
}
