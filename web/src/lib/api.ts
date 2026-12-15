const ACCESS_KEY = "skillsetu.access";

export function getAccess() {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACCESS_KEY);
}

export function setAccess(token: string | null) {
  if (typeof window === "undefined") return;
  if (!token) sessionStorage.removeItem(ACCESS_KEY);
  else sessionStorage.setItem(ACCESS_KEY, token);
}

export async function api(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
  const access = getAccess();
  if (access) headers.set("authorization", `Bearer ${access}`);
  const response = await fetch(path, { ...init, headers, credentials: "include" });
  if (response.status === 401 && retry && !path.startsWith("/api/auth/")) {
    const refreshed = await fetch("/api/auth/refresh", { method: "POST", credentials: "include" });
    if (refreshed.ok) {
      const body = (await refreshed.json()) as { accessToken?: string };
      if (body.accessToken) setAccess(body.accessToken);
      return api(path, init, false);
    }
    setAccess(null);
  }
  return response;
}

export async function readError(response: Response) {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error || "Something went wrong";
  } catch {
    return "Something went wrong";
  }
}
