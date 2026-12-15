/** Cut-out companion art for sections 1.1–5.4. */
export const STAGE_ART: Record<string, number> = {
  "1.1": require("../../assets/companion/stage-1.1.webp"),
  "1.2": require("../../assets/companion/stage-1.2.webp"),
  "1.3": require("../../assets/companion/stage-1.3.webp"),
  "1.4": require("../../assets/companion/stage-1.4.webp"),
  "2.1": require("../../assets/companion/stage-2.1.webp"),
  "2.2": require("../../assets/companion/stage-2.2.webp"),
  "2.3": require("../../assets/companion/stage-2.3.webp"),
  "3.1": require("../../assets/companion/stage-3.1.webp"),
  "3.2": require("../../assets/companion/stage-3.2.webp"),
  "3.3": require("../../assets/companion/stage-3.3.webp"),
  "3.4": require("../../assets/companion/stage-3.4.webp"),
  "4.1": require("../../assets/companion/stage-4.1.webp"),
  "4.2": require("../../assets/companion/stage-4.2.webp"),
  "4.3": require("../../assets/companion/stage-4.3.webp"),
  "4.4": require("../../assets/companion/stage-4.4.webp"),
  "5.1": require("../../assets/companion/stage-5.1.webp"),
  "5.2": require("../../assets/companion/stage-5.2.webp"),
  "5.3": require("../../assets/companion/stage-5.3.webp"),
  "5.4": require("../../assets/companion/stage-5.4.webp"),
};

export function stageArt(id: string): number {
  return STAGE_ART[id] ?? STAGE_ART["1.1"];
}
