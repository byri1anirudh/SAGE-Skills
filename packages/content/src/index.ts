import packJson from "../data/digital-marketing.json";
import type { ContentPack, Exercise, LessonRef } from "./types";

export const pack = packJson as ContentPack;

export function listLessons(source: ContentPack = pack): LessonRef[] {
  return source.units.flatMap((unit, unitIndex) =>
    unit.lessons.map((title, lessonIndex) => ({
      id: `${unitIndex}-${lessonIndex}`,
      unitIndex,
      lessonIndex,
      title,
      unitId: unit.id,
      unitTitle: unit.title,
      unitColor: unit.color,
      unitShade: unit.shade,
    })),
  );
}

export function lessonById(id: string, source: ContentPack = pack): LessonRef | undefined {
  return listLessons(source).find((lesson) => lesson.id === id);
}

/** Flagship lesson is the six core exercise types. Other lessons draw 5 items from the unit pool. */
export function buildLesson(unitIndex: number, lessonIndex: number, source: ContentPack = pack): Exercise[] {
  const unit = source.units[unitIndex];
  if (!unit) return [];
  if (unitIndex === 0 && lessonIndex === 0) return source.flagship.map((exercise) => ({ ...exercise }));
  const pool = source.pools[unit.pool] ?? [];
  const out: Exercise[] = [];
  for (let i = 0; i < 5; i++) {
    const exercise = pool[(lessonIndex + i) % pool.length];
    if (exercise) out.push({ ...exercise });
  }
  return out;
}

export function allExercises(source: ContentPack = pack): Exercise[] {
  return [...source.flagship, ...Object.values(source.pools).flat()];
}

export function exerciseById(id: string, source: ContentPack = pack): Exercise | undefined {
  return allExercises(source).find((exercise) => exercise.id === id);
}

export function dailyChallengeExercises(dayIndex: number, source: ContentPack = pack): Exercise[] {
  const mcqs = Object.values(source.pools)
    .flat()
    .filter((exercise) => exercise.type === "mcq");
  return [0, 1, 2].map((i) => {
    const exercise = mcqs[(dayIndex * 7 + i * 5) % mcqs.length];
    return { ...exercise! };
  });
}

export function reviewExercises(mistakeIds: string[], source: ContentPack = pack): Exercise[] {
  const unique = [...new Set(mistakeIds)].sort();
  return unique
    .map((id) => exerciseById(id, source))
    .filter((exercise): exercise is Exercise => Boolean(exercise))
    .slice(0, 5);
}

export function drillExercises(type: Exercise["type"], source: ContentPack = pack): Exercise[] {
  const all = allExercises(source).filter((exercise) => exercise.type === type);
  const unique = all.filter((exercise, index) => all.findIndex((item) => item.prompt === exercise.prompt) === index);
  return unique.slice(0, 3).map((exercise) => ({ ...exercise }));
}

export function goalXp(minutes: number, source: ContentPack = pack): number {
  return source.dailyGoals.find((goal) => goal.min === minutes)?.xp ?? source.dailyGoals[1]?.xp ?? 20;
}

export * from "./types";
