import AsyncStorage from "@react-native-async-storage/async-storage";
import { pushSageIfConfigured } from "./firebaseSync";
import { emptyProfile, type LearnerProfile } from "./learnerProfile";
import { migrateCourse } from "./stages";

const KEY = "skillsetu.sage.v1";

export interface MissedAsk {
  section: string;
  index: number;
  prompt: string;
}

export interface SkillRecord {
  started: boolean;
  completed: string[];
  /** Name of this skill’s egg. Empty means the companion is still unnamed. */
  companionName?: string;
  passedQuizzes?: number[];
  /** Egg introduction already finished for this course. */
  introduced?: boolean;
  xp?: number;
  streak?: number;
  /** Local calendar day, YYYY-MM-DD, of the last study action. */
  lastActive?: string;
  lastLessonId?: string | null;
  lastStep?: number;
  missed?: MissedAsk[];
  /** Right and attempted answers, keyed by section id. */
  stats?: Record<string, { correct: number; asked: number }>;
}

export function todayKey(now = new Date()) {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function withActivity(record: SkillRecord, now = new Date()): SkillRecord {
  const today = todayKey(now);
  if (record.lastActive === today) return { ...record, streak: record.streak || 1, lastActive: today };
  const previous = new Date(now);
  previous.setDate(previous.getDate() - 1);
  const streak = record.lastActive === todayKey(previous) ? (record.streak || 0) + 1 : 1;
  return { ...record, streak, lastActive: today };
}

export interface GoogleAccount {
  email: string;
  displayName: string;
  uid?: string;
}

export interface SageState {
  name: string;
  selectedCourse: string | null;
  skills: Record<string, SkillRecord>;
  /** Set after Google Sign-In. Missing when Firebase files were not in the build. */
  account: GoogleAccount | null;
  profile: LearnerProfile;
}

export function emptySage(): SageState {
  return { name: "", selectedCourse: null, skills: {}, account: null, profile: emptyProfile() };
}

export function skillRecord(state: SageState, id: string): SkillRecord {
  return state.skills[id] ?? { started: false, completed: [] };
}

export async function loadSage(): Promise<SageState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return emptySage();
    const parsed = JSON.parse(raw) as SageState;
    const migrated = migrateCourse(parsed);
    const account = parsed.account?.email ? { email: parsed.account.email, displayName: parsed.account.displayName || parsed.account.email, uid: parsed.account.uid } : null;
    const saved = parsed.profile as (LearnerProfile & { courseInterest?: string }) | undefined;
    let profile = emptyProfile();
    if (saved) {
      const { courseInterest: _removed, ...profileFields } = saved;
      profile = { ...emptyProfile(), ...profileFields, dateOfBirth: profileFields.dateOfBirth ?? "" };
    }
    return { name: parsed.name ?? "", selectedCourse: migrated.selectedCourse, skills: migrated.skills, account, profile };
  } catch {
    return emptySage();
  }
}

export async function saveSage(state: SageState) {
  await AsyncStorage.setItem(KEY, JSON.stringify(state));
  void pushSageIfConfigured(state).catch(() => undefined);
}
