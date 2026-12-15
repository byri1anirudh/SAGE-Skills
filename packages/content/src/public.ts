import catalog from "../data/digital-marketing.public.json";
import type { DailyGoalOption, ExerciseType, GoalOption, LessonRef, SkillTile } from "./types";

export interface PublicUnit {
  id: string;
  title: string;
  desc: string;
  color: string;
  shade: string;
  lessons: string[];
}

export interface PublicCatalog {
  id: string;
  version: string;
  locale: string;
  name: string;
  description: string;
  skills: SkillTile[];
  goals: GoalOption[];
  dailyGoals: DailyGoalOption[];
  units: PublicUnit[];
}

export const publicCatalog = catalog as PublicCatalog;

export function listLessons(source: PublicCatalog = publicCatalog): LessonRef[] {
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

export function goalXp(minutes: number, source: PublicCatalog = publicCatalog): number {
  return source.dailyGoals.find((goal) => goal.min === minutes)?.xp ?? source.dailyGoals[1]?.xp ?? 20;
}

export { EXERCISE_LABELS } from "./types";
export type { SkillTile, GoalOption, DailyGoalOption, LessonRef, ExerciseType };
