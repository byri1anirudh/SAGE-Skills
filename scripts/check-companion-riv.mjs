/**
 * Headless check that the Rive web runtime recognizes companion.riv.
 * This is the same file the Android runtime plays. It is not an installed-phone test.
 *
 *   node apps/mobile/scripts/check-companion-riv.mjs
 */
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, cpSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = "/tmp/sage-rive-check";
mkdirSync(dir, { recursive: true });
cpSync(resolve(root, "src/sage/companion.riv"), resolve(dir, "companion.riv"));
cpSync(resolve(root, "../../node_modules/@rive-app/canvas/rive.js"), resolve(dir, "rive.js"));
cpSync(resolve(root, "../../node_modules/@rive-app/canvas/rive.wasm"), resolve(dir, "rive.wasm"));
writeFileSync(resolve(dir, "index.html"), `<!doctype html><body>
<canvas id="c" width="280" height="280"></canvas>
<script src="/rive.js"></script>
<script>
const { Rive } = window.rive;
fetch("/companion.riv").then((r) => r.arrayBuffer()).then((buf) => {
  const rive = new Rive({
    buffer: buf,
    canvas: document.getElementById("c"),
    autoplay: true,
    stateMachines: "Companion",
    onLoad: () => {
      const inputs = (rive.stateMachineInputs("Companion") || []).map((input) => input.name);
      rive.play("move-2");
      console.log("RESULT " + JSON.stringify({
        animationNames: rive.animationNames,
        stateMachineNames: rive.stateMachineNames,
        inputs,
      }));
    },
  });
});
</script></body>`);

const server = spawn("python3", ["-m", "http.server", "8766", "--directory", dir], { stdio: "ignore" });
await new Promise((resolve) => setTimeout(resolve, 300));
const { chromium } = await import("/workspace/node_modules/playwright/index.mjs");
const browser = await chromium.launch({ headless: true, executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 320, height: 320 } });
let result = null;
page.on("console", (msg) => {
  const text = msg.text();
  if (text.startsWith("RESULT ")) result = JSON.parse(text.slice(7));
});
await page.goto("http://127.0.0.1:8766/", { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1000);
await page.locator("#c").screenshot({ path: "/opt/cursor/artifacts/sage-30-rive-companion.png" });
await browser.close();
server.kill();

const expected = ["idle", "move-1", "move-2", "move-3", "move-4", "crack-1", "crack-2", "crack-3"];
if (!result) throw new Error("Rive runtime did not report the file");
for (const name of expected) {
  if (!result.animationNames.includes(name)) throw new Error("missing animation " + name);
}
if (!result.stateMachineNames.includes("Companion")) throw new Error("missing state machine");
for (const name of ["movement", "cracks"]) {
  if (!result.inputs.includes(name)) throw new Error("missing input " + name);
}
console.log("rive runtime ok", JSON.stringify(result));
