export type ExerciseType = "mcq" | "fill" | "order" | "spot" | "headline" | "meta";

export interface Exercise {
  id: string;
  type: ExerciseType;
  prompt: string;
  explain: string;
  options?: string[];
  answer?: number | string;
  before?: string;
  after?: string;
  chips?: string[];
  items?: string[];
  correct?: string;
  hotspots?: Record<string, string>;
  answerLabel?: string;
  keywords?: string[];
  max?: number;
  example?: string;
  domain?: string;
  brand?: string;
  desc?: string;
  keyword?: string;
  url?: string;
}

export interface SkillTile {
  id: string;
  name: string;
  desc: string;
  color: string;
  icon: string;
  active: boolean;
}

export interface GoalOption {
  id: string;
  label: string;
  emoji: string;
}

export interface DailyGoalOption {
  min: number;
  label: string;
  xp: number;
}

export interface UnitDef {
  id: string;
  title: string;
  desc: string;
  color: string;
  shade: string;
  pool: string;
  lessons: string[];
}

export interface LeagueMember {
  name: string;
  xp: number;
  color: string;
}

export interface ContentPack {
  id: string;
  version: string;
  locale: string;
  name: string;
  description: string;
  skills: SkillTile[];
  goals: GoalOption[];
  dailyGoals: DailyGoalOption[];
  flagship: Exercise[];
  pools: Record<string, Exercise[]>;
  units: UnitDef[];
  leagueSample: LeagueMember[];
}

export interface LessonRef {
  id: string;
  unitIndex: number;
  lessonIndex: number;
  title: string;
  unitId: string;
  unitTitle: string;
  unitColor: string;
  unitShade: string;
}

export const EXERCISE_LABELS: Record<ExerciseType, { icon: string; label: string }> = {
  mcq: { icon: "star", label: "Choose the right answer" },
  fill: { icon: "pen", label: "Fill in the blank" },
  order: { icon: "refresh", label: "Put in order" },
  spot: { icon: "eye", label: "Spot the mistake" },
  headline: { icon: "megaphone", label: "Write ad copy" },
  meta: { icon: "search", label: "SEO challenge" },
};
