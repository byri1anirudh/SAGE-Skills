import type { AskStep } from "./lessonSteps";
import { stepsFor } from "./lessonSteps";
import { CHAPTER_1, CHAPTER_2, CHAPTER_3, CHAPTER_4, CHAPTER_5 } from "./stages";

export type CheckpointItem = { step: AskStep; clipId: string };

const chapters = { 1: CHAPTER_1, 2: CHAPTER_2, 3: CHAPTER_3, 4: CHAPTER_4, 5: CHAPTER_5 } as const;

/** Ten questions spread across one chapter. Clip ids point at the original narration. */
export function chapterCheckpoint(module: 1 | 2 | 3 | 4 | 5): CheckpointItem[] {
  const pool: CheckpointItem[] = [];
  const reviews: CheckpointItem[] = [];
  for (const id of chapters[module]) {
    (stepsFor(id) ?? []).forEach((step, index) => {
      if (step.kind !== "ask") return;
      const item = { step, clipId: `${id}-${index}` };
      if (step.review) reviews.push(item);
      else pool.push(item);
    });
  }
  const stride = Math.max(1, Math.floor(pool.length / 10));
  const picked: CheckpointItem[] = [];
  for (let i = 0; i < pool.length && picked.length < 10; i += stride) picked.push(pool[i]);
  for (const form of ["mcq", "bool", "blank", "match"] as const) {
    if (picked.some((item) => item.step.form === form)) continue;
    const found = [...pool, ...reviews].find((item) => item.step.form === form && !picked.includes(item));
    if (!found) continue;
    const duplicate = picked.findIndex((item, index) => picked.slice(0, index).some((earlier) => earlier.step.form === item.step.form));
    if (duplicate >= 0) picked[duplicate] = found;
  }
  return picked.slice(0, 10);
}
