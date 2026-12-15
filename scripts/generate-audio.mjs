/**
 * Rebuild offline narration after lesson edits:
 *   node apps/mobile/scripts/generate-audio.mjs
 *
 * Microsoft Edge neural TTS via the free edge-tts package.
 * Voices, rate, and pitch come from src/sage/narrationVoices.ts.
 * Writes 24 kbps mono mp3s and src/sage/narration/index.ts.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(mobile, "..");
const dump = spawnSync("npx", ["--yes", "tsx", path.join(mobile, "scripts/dump-narration.ts")], { cwd: repo, encoding: "utf8" });
if (dump.status !== 0) {
  console.error(dump.stdout, dump.stderr);
  process.exit(dump.status ?? 1);
}
const tts = spawnSync("python3", [path.join(mobile, "scripts/generate-audio.py"), "/tmp/narration-catalog.json"], { stdio: "inherit" });
process.exit(tts.status ?? 1);
