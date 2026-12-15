import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./db";

const ACCESS_TTL = "15m";
const REFRESH_DAYS = 30;

function accessSecret() {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_ACCESS_SECRET must be at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  const rounds = process.env.VITEST ? 4 : 10;
  return bcrypt.hash(password, rounds);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function signAccessToken(user: { id: string; email: string }) {
  return new SignJWT({ email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(accessSecret());
}

export async function readAccessToken(header: string | null) {
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(header.slice(7), accessSecret());
    if (!payload.sub) return null;
    return { id: payload.sub, email: String(payload.email ?? "") };
  } catch {
    return null;
  }
}

export function newRefreshToken() {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);
  return { token, tokenHash, expiresAt };
}

export async function issueRefreshToken(userId: string) {
  const fresh = newRefreshToken();
  await prisma.refreshToken.create({
    data: { userId, tokenHash: fresh.tokenHash, expiresAt: fresh.expiresAt },
  });
  return fresh.token;
}

/** Rotate a refresh token. Reuse of a revoked token revokes every session for that user. */
export async function rotateRefreshToken(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash } });
  if (!row) return null;
  if (row.revokedAt || row.expiresAt.getTime() < Date.now()) {
    await prisma.refreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return null;
  }
  const fresh = newRefreshToken();
  const created = await prisma.refreshToken.create({
    data: { userId: row.userId, tokenHash: fresh.tokenHash, expiresAt: fresh.expiresAt },
  });
  await prisma.refreshToken.update({
    where: { id: row.id },
    data: { revokedAt: new Date(), replacedById: created.id },
  });
  const user = await prisma.user.findUnique({ where: { id: row.userId } });
  if (!user) return null;
  return { user, refreshToken: fresh.token };
}

export async function revokeRefreshToken(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export const REFRESH_COOKIE = "skillsetu_refresh";

export function readCookie(request: Request, name: string) {
  const raw = request.headers.get("cookie") ?? "";
  const match = raw
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(name.length + 1));
  } catch {
    return null;
  }
}

export function refreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: REFRESH_DAYS * 24 * 60 * 60,
  };
}
