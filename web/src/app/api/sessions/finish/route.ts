import { NextResponse } from "next/server";
import { asFailure, error, json, limit, parseBody, requireUser } from "@/server/http";
import { submitLesson } from "@/server/progress";
import { finishSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const body = await parseBody(request, finishSchema);
  if (body instanceof NextResponse) return body;
  const userId: string = auth.user.id;
  const result = await submitLesson(userId, {
    clientId: body.clientId,
    kind: body.kind,
    lessonId: body.lessonId ?? null,
    drillType: body.drillType ?? null,
    attempts: body.attempts,
    startedAt: body.startedAt,
    refillAt: body.refillAt,
  });
  const failed = asFailure(result);
  if (failed) return error(failed.error, failed.status);
  return json(result);
}
