import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../App.tsx", import.meta.url), "utf8");
const sage = readFileSync(new URL("./SageApp.tsx", import.meta.url), "utf8");
const online = readFileSync(new URL("../SkillSetuApp.tsx", import.meta.url), "utf8");

assert.equal(app.includes('from "./src/SkillSetuApp"'), false);
assert.equal(app.includes('from "./src/sage/SageApp"'), false);
assert.equal(app.includes("hideAsync"), true);
const motion = readFileSync(new URL("./motion.tsx", import.meta.url), "utf8");
const art = readFileSync(new URL("./Art.tsx", import.meta.url), "utf8");
assert.equal(art.includes('from "react-native-reanimated"'), false);
assert.equal(motion.includes("function loadReanimated"), true);
assert.equal(sage.includes("hideAsync"), true);
assert.equal(/^void SplashScreen\.preventAutoHideAsync/m.test(online), false);
console.log("splash boot guard ok");
