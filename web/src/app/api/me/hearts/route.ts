import { error, json, limit, requireUser } from "@/server/http";
import { publicUser, refillUserHearts } from "@/server/progress";

export async function POST(request: Request) {
  const blocked = limit(request, "api", 30);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const user = await refillUserHearts(auth.user.id);
  if (!user) return error("Sign in required", 401);
  return json({ user: publicUser(user) });
}
