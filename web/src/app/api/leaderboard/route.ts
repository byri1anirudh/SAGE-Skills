import { json, limit, requireUser } from "@/server/http";
import { leaderboard } from "@/server/progress";

export async function GET(request: Request) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const board = await leaderboard();
  return json({ ...board, you: auth.user.id });
}
