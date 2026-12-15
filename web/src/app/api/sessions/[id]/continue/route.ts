import { asFailure, error, json, limit, requireUser } from "@/server/http";
import { advanceSession } from "@/server/progress";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const { id } = await context.params;
  const userId: string = auth.user.id;
  const result = await advanceSession(userId, id);
  const failed = asFailure(result);
  if (failed) return error(failed.error, failed.status);
  return json(result);
}
