import { NextResponse } from "next/server";
import { asFailure, error, json, limit, parseBody, requireUser } from "@/server/http";
import { answerSession } from "@/server/progress";
import { answerSchema } from "@/server/schemas";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const body = await parseBody(request, answerSchema);
  if (body instanceof NextResponse) return body;
  const { id } = await context.params;
  const userId: string = auth.user.id;
  const result = await answerSession(userId, id, body.answer);
  const failed = asFailure(result);
  if (failed) return error(failed.error, failed.status);
  return json(result);
}
