function apiBase() {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  if (configured === "same-origin" && typeof window !== "undefined") return window.location.origin;
  return (configured || "http://127.0.0.1:4317").replace(/\/$/, "");
}

const API = apiBase();

let access = "";
let refresh = "";

export function signedIn() {
  return Boolean(access);
}

async function read(response: Response) {
  const body = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(body.error || "Something went wrong");
  return body as Record<string, unknown>;
}

export async function register(input: { email: string; password: string; name: string; ageConfirmed: boolean }) {
  const body = await read(
    await fetch(`${API}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...input, client: "mobile", dailyGoalMin: 10 }),
    }),
  );
  access = String(body.accessToken);
  refresh = String(body.refreshToken ?? "");
  return body.user as AccountUser;
}

export async function login(email: string, password: string) {
  const body = await read(
    await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, client: "mobile" }),
    }),
  );
  access = String(body.accessToken);
  refresh = String(body.refreshToken ?? "");
  return body.user as AccountUser;
}

export async function call(path: string, init: RequestInit = {}) {
  const run = () =>
    fetch(`${API}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${access}`,
        ...(init.headers ?? {}),
      },
    });
  let response = await run();
  if (response.status === 401 && refresh) {
    const rotated = await read(
      await fetch(`${API}/api/auth/refresh`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ refreshToken: refresh }),
      }),
    );
    access = String(rotated.accessToken);
    refresh = String(rotated.refreshToken ?? refresh);
    response = await run();
  }
  return read(response);
}

export interface Progress {
  name: string;
  xp: number;
  weeklyXp: number;
  streak: number;
  hearts: number;
  completed: string[];
  perfect: number;
  mistakes: string[];
  dailyGoal: number;
  daily: { date: string; xp: number };
  challengeDate: string | null;
  briefs: { id: string; title: string; score: number; date: string }[];
}

export interface AccountUser {
  id: string;
  email: string;
  progress: Progress;
  certificates: { code: string; title: string; issuedAt: string }[];
}

export interface PublicExercise {
  id: string;
  type: "mcq" | "fill" | "order" | "spot" | "headline" | "meta";
  prompt: string;
  options?: string[];
  before?: string;
  after?: string;
  chips?: string[];
  slotCount?: number;
  bank?: string[];
  keywords?: string[];
  max?: number;
  domain?: string;
  brand?: string;
  desc?: string;
  keyword?: string;
  url?: string;
  hotspots?: Record<string, string>;
  retry: boolean;
}
