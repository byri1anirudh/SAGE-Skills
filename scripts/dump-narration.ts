import { writeFileSync } from "node:fs";
import { narrationClips, STEP_IDS } from "../src/sage/lessonSteps";
import { PYTHON_CATALOG } from "../src/sage/pythonCourse";
import { PYTHON_STEPS } from "../src/sage/pythonSteps";

const clips = [
  ...STEP_IDS.flatMap((section) => narrationClips(section)),
  ...PYTHON_CATALOG.filter((section) => section.ready).flatMap((section) => narrationClips(section.id, PYTHON_STEPS[section.id], `py-${section.id}`)),
];
writeFileSync("/tmp/narration-catalog.json", JSON.stringify(clips));
console.log(`wrote ${clips.length} clips`);
