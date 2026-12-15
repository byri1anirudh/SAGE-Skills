import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pack } from "@skillsetu/content";
import { istDate, weekKey } from "@skillsetu/engine";

function loadEnv() {
  const file = resolve(process.cwd(), ".env");
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  for (const line of text.split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(?:"([^"]*)"|'([^']*)'|(.*))$/);
    if (!match || process.env[match[1]!]) continue;
    process.env[match[1]!] = match[2] ?? match[3] ?? match[4] ?? "";
  }
}

loadEnv();

const demoLessons = ["0-0", "0-1", "0-2", "0-3", "1-0", "1-1"];
const demoMistakes = ["s2", "f-meta", "a5"];

async function main() {
  const { prisma } = await import("../src/server/db");
  const { hashPassword } = await import("../src/server/auth");
  const today = istDate();
  const week = weekKey(today);
  const email = "kavya@sesacademy.in";
  if (process.env.SEED_MODE === "if-empty") {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log("Demo account already present. Skipping seed.");
      return;
    }
  }
  const passwordHash = await hashPassword("LearnFree1!");
  const sampleHash = await hashPassword(randomBytes(24).toString("hex"));

  await prisma.user.deleteMany({ where: { email } });

  await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: "Kavya",
      goal: "job",
      dailyGoalMin: 10,
      xp: 245,
      weeklyXp: 245,
      weekKey: week,
      streak: 6,
      lastActive: today,
      hearts: 4,
      perfectCount: 3,
      ageConfirmed: true,
      dailyDate: today,
      dailyXp: 15,
      completions: { create: demoLessons.map((lessonId) => ({ lessonId })) },
      mistakes: { create: demoMistakes.map((exerciseId) => ({ exerciseId })) },
    },
  });

  const samples = pack.leagueSample.map((member, index) => ({
    email: `sample.${index}@skillsetu.local`,
    name: member.name,
    xp: member.xp,
  }));
  for (const sample of samples) {
    await prisma.user.deleteMany({ where: { email: sample.email } });
    await prisma.user.create({
      data: {
        email: sample.email,
        passwordHash: sampleHash,
        name: sample.name,
        xp: sample.xp,
        weeklyXp: sample.xp,
        weekKey: week,
        streak: 3,
        lastActive: today,
        ageConfirmed: true,
        dailyDate: today,
      },
    });
  }

  console.log(`Seeded ${email} and ${samples.length} league placeholders.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
