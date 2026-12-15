import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\//i.test(databaseUrl)) {
  console.error("DATABASE_URL must be a Postgres URL for the Vercel build. Local dev keeps SQLite and uses `pnpm dev:web`.");
  process.exit(1);
}
if (!process.env.DIRECT_URL) process.env.DIRECT_URL = databaseUrl;

const secret = process.env.JWT_ACCESS_SECRET ?? "";
if (secret.length < 32) {
  console.error("JWT_ACCESS_SECRET must be at least 32 characters.");
  process.exit(1);
}

const schema = "prisma/schema.postgresql.prisma";
const mobileOut = resolve("public/m");

function run(command, args, extraEnv = {}) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("pnpm", ["exec", "prisma", "generate", "--schema", schema]);
run("pnpm", ["exec", "prisma", "migrate", "deploy", "--schema", schema]);

if (process.env.SEED_ON_BUILD !== "false") {
  run("pnpm", ["exec", "tsx", "prisma/seed.ts"], { SEED_MODE: "if-empty" });
}

rmSync(mobileOut, { recursive: true, force: true });
mkdirSync(mobileOut, { recursive: true });
run("pnpm", ["--dir", "../mobile", "exec", "expo", "export", "--platform", "web", "--output-dir", mobileOut], {
  EXPO_BASE_URL: "/m",
  EXPO_PUBLIC_API_URL: "same-origin",
});

run("pnpm", ["exec", "next", "build"]);
