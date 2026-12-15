import { NextResponse } from "next/server";
import { asFailure, error, json, limit, parseBody, requireUser } from "@/server/http";
import { saveBrief } from "@/server/progress";
import { briefSchema } from "@/server/schemas";

export async function POST(request: Request) {
  const blocked = limit(request, "api", 30);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const body = await parseBody(request, briefSchema);
  if (body instanceof NextResponse) return body;
  const userId: string = auth.user.id;
  const saved = await saveBrief(userId, body);
  const failed = asFailure(saved);
  if (failed) return error(failed.error, failed.status);
  return json(saved);
}
