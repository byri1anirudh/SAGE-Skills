import { NextResponse } from "next/server";
import { asFailure, error, json, limit, parseBody, requireUser } from "@/server/http";
import { openSession } from "@/server/progress";
import { sessionSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const body = await parseBody(request, sessionSchema);
  if (body instanceof NextResponse) return body;
  const userId: string = auth.user.id;
  const opened = await openSession(userId, body.kind, body.lessonId ?? null, body.drillType ?? null);
  const failed = asFailure(opened);
  if (failed) return error(failed.error, failed.status);
  return json(opened);
}
