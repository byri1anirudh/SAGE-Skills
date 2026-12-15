import { REFRESH_COOKIE, readCookie, refreshCookieOptions, revokeRefreshToken } from "@/server/auth";
import { json, limit } from "@/server/http";

export async function POST(request: Request) {
  const blocked = limit(request, "auth", 20);
  if (blocked) return blocked;
  const token = readCookie(request, REFRESH_COOKIE);
  if (token) await revokeRefreshToken(token);
  const response = json({ ok: true });
  response.cookies.set(REFRESH_COOKIE, "", { ...refreshCookieOptions(), maxAge: 0 });
  return response;
}
