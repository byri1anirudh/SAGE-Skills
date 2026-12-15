import { NextResponse, type NextRequest } from "next/server";

function allowedOrigin(origin: string | null) {
  if (!origin) return null;
  const list = (process.env.CORS_ORIGINS ?? "http://127.0.0.1:4318,http://localhost:4318")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list.includes(origin) ? origin : null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/m" || pathname === "/m/") {
    const url = request.nextUrl.clone();
    url.pathname = "/m/index.html";
    return NextResponse.rewrite(url);
  }

  const origin = allowedOrigin(request.headers.get("origin"));
  if (request.method === "OPTIONS") {
    const response = new NextResponse(null, { status: 204 });
    applyCors(response, origin);
    return response;
  }
  const response = NextResponse.next();
  applyCors(response, origin);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }
  return response;
}

function applyCors(response: NextResponse, origin: string | null) {
  if (!origin) return;
  response.headers.set("Access-Control-Allow-Origin", origin);
  response.headers.set("Access-Control-Allow-Credentials", "true");
  response.headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  response.headers.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  response.headers.set("Vary", "Origin");
}

export const config = { matcher: ["/api/:path*", "/m", "/m/"] };
