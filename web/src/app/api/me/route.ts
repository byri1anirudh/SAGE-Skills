import { NextResponse } from "next/server";
import { error, json, limit, parseBody, requireUser } from "@/server/http";
import { publicUser, refreshClocks, updateProfile } from "@/server/progress";
import { profileSchema } from "@/server/schemas";

export async function GET(request: Request) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const user = await refreshClocks(auth.user.id);
  if (!user) return error("Sign in required", 401);
  return json({ user: publicUser(user) });
}

export async function PATCH(request: Request) {
  const blocked = limit(request, "api", 60);
  if (blocked) return blocked;
  const auth = await requireUser(request);
  if (!auth.user) return auth.response;
  const body = await parseBody(request, profileSchema);
  if (body instanceof NextResponse) return body;
  const user = await updateProfile(auth.user.id, body);
  if (!user) return error("Sign in required", 401);
  return json({ user: publicUser(user) });
}
