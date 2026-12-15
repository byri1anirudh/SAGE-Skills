import { mkdirSync } from "node:fs";
import { chromium, firefox, webkit, devices } from "playwright";
import { chapterCheckpoint } from "../src/sage/chapterQuiz.ts";
import { stepsFor } from "../src/sage/lessonSteps.ts";

const base = process.env.SAGE_WEB_URL ?? "http://127.0.0.1:41731";
const shots = process.env.SAGE_SHOTS ?? "/opt/cursor/artifacts";
mkdirSync(shots, { recursive: true });

const steps = stepsFor("1.1");
const browsers = { chromium, firefox, webkit };
const desktops = [
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

function noise(text) {
  return /Download the React DevTools|favicon|Failed to load resource: the server responded with a status of 404/.test(text);
}

async function waitForStep(page, step) {
  const label = step.kind === "ask" ? (step.form === "blank" ? step.before : step.prompt) : step.kind === "recap" ? "Recap" : step.title;
  await page.getByText(label, { exact: false }).first().waitFor({ timeout: 15000 });
}

async function goldWord(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-testid="narration-text"]');
    if (!root) return false;
    return [...root.querySelectorAll("span")].some((node) => getComputedStyle(node).color === "rgb(232, 200, 114)");
  });
}

async function waitGold(page) {
  const start = Date.now();
  let tapped = false;
  while (Date.now() - start < 8000) {
    if (await goldWord(page)) return true;
    const hint = await page.getByText("Tap to listen").count();
    if (hint && !tapped) {
      tapped = true;
      await page.getByTestId("narration-text").click();
    }
    await page.waitForTimeout(250);
  }
  return goldWord(page);
}

async function openLesson(page) {
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("skip-opening").click({ timeout: 20000 });
  await page.getByTestId("skill-digital-marketing").click();
  await page.getByTestId("companion-name").fill("Nila");
  await page.getByTestId("egg-continue").click();
  await page.getByTestId("lesson-1.1").click();
  await waitForStep(page, steps[0]);
}

async function answer(page, step, keyboard) {
  if (keyboard && step.form === "mcq") {
    await page.keyboard.press(String(step.answer + 1));
    await page.keyboard.press("Enter");
  } else if (step.form === "mcq") {
    await page.getByTestId(`option-${step.answer}`).click();
    await page.getByTestId("check").click();
  } else if (step.form === "bool") {
    await page.getByTestId(step.answer ? "bool-true" : "bool-false").click();
    await page.getByTestId("check").click();
  } else if (step.form === "blank") {
    await page.getByTestId(`blank-${step.answer}`).click();
    await page.getByTestId("check").click();
  } else if (step.form === "match") {
    for (let i = 0; i < step.pairs.length; i += 1) {
      await page.getByTestId(`match-left-${i}`).click();
      await page.getByTestId(`match-right-${step.pairs[i].right}`).click();
    }
    await page.getByTestId("check").click();
  }
  await page.locator('[data-testid="sheet-ok"], [data-testid="sheet-miss"]').first().waitFor({ timeout: 10000 });
  if (await page.getByTestId("sheet-miss").count()) {
    throw new Error(`Wrong answer for: ${step.prompt}`);
  }
  await page.getByTestId("continue").click();
}

async function finishLesson(page, { startAt = 0, keyboardFirst = false } = {}) {
  let keyboardUsed = false;
  for (let i = startAt; i < steps.length; i += 1) {
    const step = steps[i];
    await waitForStep(page, step);
    if (step.kind === "concept" || step.kind === "review") {
      await page.getByTestId("concept-continue").click();
    } else if (step.kind === "recap") {
      await page.getByTestId("recap-finish").click();
    } else {
      const useKeys = keyboardFirst && !keyboardUsed && step.form === "mcq";
      if (useKeys) keyboardUsed = true;
      await answer(page, step, useKeys);
    }
  }
  await page.getByTestId("lesson-done").waitFor({ timeout: 15000 });
}

async function layout(page, kind, width) {
  if (kind === "desktop") {
    const rail = await page.getByTestId("lesson-rail").boundingBox();
    const hero = await page.getByTestId("lesson-hero").boundingBox();
    if (!rail || !hero) throw new Error("desktop layout missing rail or hero");
    if (hero.x < rail.x + rail.width - 4) throw new Error(`hero is not beside the sidebar (${hero.x} vs ${rail.x + rail.width})`);
    if (hero.width < Math.min(640, width * 0.45)) throw new Error(`hero too narrow: ${hero.width}`);
    if (rail.width < 200) throw new Error(`sidebar too narrow: ${rail.width}`);
  } else if (kind === "tablet") {
    const rail = await page.getByTestId("lesson-rail").boundingBox();
    const hero = await page.getByTestId("lesson-hero").boundingBox();
    if (!rail || !hero) throw new Error("tablet layout missing rail or hero");
    if (hero.y < rail.y + 24) throw new Error("tablet hero should sit under the chapter bar");
  } else {
    if (await page.getByTestId("lesson-rail").count()) throw new Error("phone should not show the desktop rail");
    if (await page.getByTestId("lesson-hero").count()) throw new Error("phone should keep the stacked lesson");
  }
}

async function run(name, browserName, contextOptions, { prepare, keyboardFirst = false, afterDone } = {}) {
  const only = (process.env.SAGE_ONLY ?? "").split(",").filter(Boolean);
  if (only.length && !only.includes(name)) return { name, ok: true, skipped: true, ms: 0, errors: [] };
  const browser = await browsers[browserName].launch();
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error" && !noise(msg.text())) errors.push(`console: ${msg.text()}`);
  });
  const started = Date.now();
  try {
    await openLesson(page);
    const startAt = (await prepare?.(page)) ?? 0;
    await finishLesson(page, { startAt, keyboardFirst });
    await afterDone?.(page);
    const real = errors.filter((line) => !noise(line));
    if (real.length) throw new Error(real.slice(0, 8).join("\n"));
    return { name, ok: true, ms: Date.now() - started, errors: [] };
  } catch (error) {
    const file = `${shots}/fail-${name.replace(/[^a-z0-9]+/gi, "-")}.png`;
    await page.screenshot({ path: file }).catch(() => undefined);
    return { name, ok: false, ms: Date.now() - started, errors: [String(error), ...errors].slice(0, 12), file };
  } finally {
    await browser.close();
  }
}

const jobs = [];
for (const browserName of ["chromium", "firefox", "webkit"]) {
  for (const viewport of desktops) {
    const label = `${browserName}-${viewport.width}x${viewport.height}`;
    jobs.push(() => run(label, browserName, { viewport }, {
      keyboardFirst: label === "chromium-1366x768",
      afterDone: label === "chromium-1366x768" ? async (page) => { await page.screenshot({ path: `${shots}/desktop-1366-celebration.png` }); } : undefined,
      prepare: async (page) => {
        await layout(page, "desktop", viewport.width);
        if (label === "chromium-1366x768") {
          const heard = await waitGold(page);
          await page.screenshot({ path: `${shots}/desktop-1366-concept.png` });
          if (!heard) throw new Error("no gold highlight on the desktop concept card");
          await page.getByTestId("concept-continue").click();
          await waitForStep(page, steps[1]);
          await layoutQuestion(page, true);
          await page.screenshot({ path: `${shots}/desktop-1366-question.png` });
          return 1;
        }
        if (label === "firefox-1440x900") {
          let heard = await waitGold(page);
          if (!heard) {
            await page.mouse.click(780, 420);
            heard = await waitGold(page);
          }
          await page.screenshot({ path: `${shots}/firefox-desktop.png` });
          if (!heard) throw new Error("Firefox did not start narration after a gesture");
        }
        return 0;
      },
    }));
  }
}

jobs.push(() => run("webkit-iphone", "webkit", { ...devices["iPhone 13"] }, {
  prepare: async (page) => {
    await layout(page, "phone");
    const heard = await waitGold(page);
    await page.screenshot({ path: `${shots}/iphone-safari-narration.png` });
    await page.screenshot({ path: `${shots}/phone-concept.png` });
    if (!heard) throw new Error("no gold highlight on the iPhone concept card");
    return 0;
  },
}));

jobs.push(() => run("chromium-pixel", "chromium", { ...devices["Pixel 7"] }, {
  afterDone: async (page) => { await page.screenshot({ path: `${shots}/phone-celebration.png` }); },
  prepare: async (page) => {
    await layout(page, "phone");
    await page.getByTestId("concept-continue").click();
    await waitForStep(page, steps[1]);
    await layoutQuestion(page, false);
    await page.screenshot({ path: `${shots}/android-chrome-question.png` });
    return 1;
  },
}));

jobs.push(() => run("chromium-tablet-820", "chromium", { viewport: { width: 820, height: 1180 } }, {
  prepare: async (page) => {
    await layout(page, "tablet");
    await page.getByTestId("concept-continue").click();
    await waitForStep(page, steps[1]);
    await layoutQuestion(page, true);
    return 1;
  },
}));

async function layoutQuestion(page, sideBySide) {
  const a = await page.getByTestId("option-0").boundingBox();
  const b = await page.getByTestId("option-1").boundingBox();
  if (!a || !b) throw new Error("options missing");
  const row = Math.abs(a.y - b.y) < 16 && b.x > a.x + 30;
  if (sideBySide && !row) throw new Error(`expected two-column options, got y ${a.y}/${b.y} x ${a.x}/${b.x}`);
  if (!sideBySide && row) throw new Error("phone options should stack");
}

async function captureHome() {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  try {
    await openLesson(page);
    await page.getByTestId("concept-continue").click();
    await waitForStep(page, steps[1]);
    const wrong = steps[1].form === "mcq" ? (steps[1].answer === 0 ? 1 : 0) : 0;
    await page.getByTestId(`option-${wrong}`).click();
    await page.getByTestId("check").click();
    await page.getByTestId("sheet-miss").waitFor();
    await page.getByTestId("lesson-back").click();
    await page.getByTestId("continue-learning").waitFor();
    await page.getByTestId("progress-meter").waitFor();
    await page.getByTestId("practice-misses").waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-home.png` });
    await page.getByTestId("practice-misses").click();
    await page.getByTestId("lesson-screen").waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-practice.png` });
    return { name: "home-and-practice", ok: true, ms: 0, errors: [] };
  } catch (error) {
    await page.screenshot({ path: `${shots}/fail-home.png` }).catch(() => undefined);
    return { name: "home-and-practice", ok: false, ms: 0, errors: [String(error)] };
  } finally {
    await browser.close();
  }
}

async function captureRound() {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  const today = new Date();
  const lastActive = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  await page.addInitScript((active) => {
    localStorage.setItem("skillsetu.sage.opening.v1", "1");
    localStorage.setItem("skillsetu.sage.v1", JSON.stringify({
      name: "",
      selectedCourse: "digital-marketing",
      account: null,
      profile: { fullName: "", email: "", phone: "", cityState: "", educationOrOccupation: "", dateOfBirth: "", consent: false },
      skills: {
        "digital-marketing": {
          started: true,
          introduced: true,
          companionName: "Nila",
          completed: ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2"],
          xp: 180,
          streak: 3,
          lastActive: active,
          missed: [{ section: "1.1", index: 1, prompt: "Where does this work begin?" }],
          stats: { "1.1": { correct: 30, asked: 35 }, "2.1": { correct: 10, asked: 13 } },
        },
      },
    }));
  }, lastActive);
  try {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.getByTestId("course-path").waitFor({ timeout: 20000 });
    await page.getByTestId("lesson-2.1").waitFor();
    await page.getByTestId("lesson-3.1").waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-cracked-egg.png` });
    await page.getByTestId("open-progress").click();
    await page.getByTestId("progress-overview").waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-progress.png` });
    return { name: "progress-and-cracks", ok: true, ms: 0, errors: [] };
  } catch (error) {
    await page.screenshot({ path: `${shots}/fail-progress.png` }).catch(() => undefined);
    return { name: "progress-and-cracks", ok: false, ms: 0, errors: [String(error)] };
  } finally {
    await browser.close();
  }
}

function courseState(completed) {
  const today = new Date();
  const lastActive = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    name: "",
    selectedCourse: "digital-marketing",
    account: null,
    profile: { fullName: "", email: "", phone: "", cityState: "", educationOrOccupation: "", dateOfBirth: "", consent: false },
    skills: {
      "digital-marketing": {
        started: true,
        introduced: true,
        companionName: "Nila",
        completed,
        xp: 180,
        streak: 3,
        lastActive,
        missed: [],
        stats: {},
      },
    },
  };
}

async function showCourse(page, completed) {
  await page.addInitScript((state) => {
    localStorage.setItem("skillsetu.sage.opening.v1", "1");
    localStorage.setItem("skillsetu.sage.v1", JSON.stringify(state));
  }, courseState(completed));
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("course-path").waitFor({ timeout: 20000 });
}

async function captureRound3() {
  const browser = await chromium.launch();
  const errors = [];
  try {
    const desk = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await desk.newPage();
    const ch1 = ["1.1", "1.2", "1.3", "1.4"];
    const ch2 = ["2.1", "2.2", "2.3"];
    const ch3 = ["3.1", "3.2", "3.3", "3.4"];
    await showCourse(page, ch1);
    await page.getByTestId("lesson-1.1").click();
    await page.getByTestId("concept-card").waitFor();
    await page.getByTestId("companion-stage-1.1").first().waitFor();
    await page.screenshot({ path: `${shots}/peacock-egg-ch1.png` });
    await showCourse(page, [...ch1, ...ch2, ...ch3]);
    await page.getByTestId("lesson-3.1").click();
    await page.getByTestId("companion-stage-3.1").first().waitFor();
    await page.screenshot({ path: `${shots}/peacock-egg-ch3-glow.png` });
    await showCourse(page, [...ch1, ...ch2, ...ch3, "4.1", "4.2"]);
    await page.getByTestId("lesson-4.1").click();
    await page.getByTestId("companion-stage-4.1").first().waitFor();
    await page.getByTestId("concept-card").waitFor();
    await page.screenshot({ path: `${shots}/peacock-egg-ch4-shells.png` });
    await page.screenshot({ path: `${shots}/desktop-1366-chapter4-concept.png` });
    await showCourse(page, [...ch1, ...ch2, ...ch3, "4.1", "4.2", "4.3"]);
    await page.getByTestId("lesson-4.4").click();
    await page.getByTestId("concept-card").waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-chapter44.png` });
    const ch4 = ["4.1", "4.2", "4.3", "4.4"];
    await showCourse(page, [...ch1, ...ch2, ...ch3, ...ch4]);
    await page.getByTestId("companion-stage-5.1").first().waitFor();
    await page.getByTestId("open-hatch").click();
    await page.getByTestId("hatch-moment").waitFor();
    await page.getByTestId("companion-baby").waitFor({ timeout: 8000 });
    await page.screenshot({ path: `${shots}/peacock-hatchling.png` });
    await page.getByTestId("hatch-close").click();
    await page.getByTestId("lesson-5.1").click();
    await page.getByTestId("concept-card").waitFor();
    await page.getByTestId("companion-stage-5.1").first().waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-chapter5-concept.png` });
    await page.screenshot({ path: `${shots}/peacock-chick-wet.png` });
    await showCourse(page, [...ch1, ...ch2, ...ch3, ...ch4, "5.1", "5.2", "5.3", "5.4"]);
    await page.getByTestId("companion-stage-5.4").first().waitFor();
    await page.screenshot({ path: `${shots}/peacock-chick-dry.png` });
    await page.getByTestId("quiz-5").click();
    await page.getByTestId("lesson-screen").waitFor();
    const chapter5 = chapterCheckpoint(5);
    for (const item of chapter5) {
      await answer(page, item.step, false);
    }
    await page.getByTestId("quiz-result").waitFor({ timeout: 15000 });
    await page.getByTestId("companion-stage-5.1").first().waitFor();
    await page.screenshot({ path: `${shots}/desktop-1366-chapter5-quiz.png` });
    await page.getByTestId("lesson-back").click();
    await page.getByTestId("course-path").waitFor();
    await page.getByTestId("quiz-1").click();
    await page.getByTestId("lesson-screen").waitFor();
    const paper = chapterCheckpoint(1);
    for (const item of paper) {
      await answer(page, item.step, false);
    }
    await page.getByTestId("quiz-result").waitFor({ timeout: 15000 });
    await page.screenshot({ path: `${shots}/desktop-1366-quiz-result.png` });
    await desk.close();

    const phone = await browser.newContext({ ...devices["iPhone 13"] });
    const mobile = await phone.newPage();
    await showCourse(mobile, []);
    await mobile.getByTestId("lesson-4.1").click();
    await mobile.getByTestId("concept-continue").click();
    await mobile.getByTestId("lesson-screen").waitFor();
    await mobile.screenshot({ path: `${shots}/phone-chapter4-question.png` });
    await phone.close();
    const phone5 = await browser.newContext({ ...devices["iPhone 13"] });
    const mobile5 = await phone5.newPage();
    await showCourse(mobile5, []);
    await mobile5.getByTestId("lesson-5.1").click();
    await mobile5.getByTestId("concept-continue").click();
    await mobile5.getByTestId("lesson-screen").waitFor();
    await mobile5.screenshot({ path: `${shots}/phone-chapter5-question.png` });
    await phone5.close();
    return { name: "round3-shots", ok: true, ms: 0, errors };
  } catch (error) {
    return { name: "round3-shots", ok: false, ms: 0, errors: [String(error), ...errors] };
  } finally {
    await browser.close();
  }
}

async function captureRound5() {
  const browser = await chromium.launch();
  try {
    const desk = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const page = await desk.newPage();
    await page.setContent(`<!doctype html><title>SAGE Skills</title><body style="margin:0;background:#dee1e6;font-family:system-ui">
      <div style="height:40px;background:#dee1e6;display:flex;align-items:flex-end;padding:0 8px">
        <div style="background:#fff;border-radius:10px 10px 0 0;height:34px;display:flex;align-items:center;gap:8px;padding:0 14px;min-width:180px">
          <img src="${base}/favicon-16.png?v=0.2.16" width="16" height="16" alt="" style="image-rendering:pixelated" />
          <span style="font-size:13px;color:#202124">SAGE Skills</span>
        </div>
      </div>
      <img src="${base}/favicon-32.png?v=0.2.16" width="32" height="32" alt="" style="margin:16px" />
    </body>`);
    await page.locator("img").first().waitFor();
    await page.screenshot({ path: `${shots}/tab-favicon.png`, clip: { x: 0, y: 0, width: 420, height: 90 } });
    await showCourse(page, []);
    await page.screenshot({ path: `${shots}/learn-desktop.png` });
    const blankAt = steps.findIndex((step) => step.kind === "ask" && step.form === "blank");
    await page.getByTestId("lesson-1.1").click();
    for (let i = 0; i < blankAt; i += 1) {
      const step = steps[i];
      if (step.kind === "concept" || step.kind === "review") await page.getByTestId("concept-continue").click();
      else if (step.kind === "recap") await page.getByTestId("recap-finish").click();
      else await answer(page, step, false);
    }
    await page.getByTestId("blank-question").waitFor();
    await page.screenshot({ path: `${shots}/blank-desktop.png` });
    const blank = steps[blankAt];
    const wrong = blank.answer === 0 ? 1 : 0;
    await page.getByTestId(`blank-${wrong}`).click();
    await page.getByTestId("check").click();
    await page.getByTestId("sheet-miss").waitFor();
    await page.screenshot({ path: `${shots}/blank-desktop-wrong.png` });
    await page.getByTestId("continue").click();
    await page.getByTestId(`blank-${blank.answer}`).click();
    await page.getByTestId("check").click();
    await page.getByTestId("sheet-ok").waitFor();
    await page.screenshot({ path: `${shots}/blank-desktop-right.png` });
    await desk.close();

    const phone = await browser.newContext({ ...devices["iPhone 13"] });
    const mobile = await phone.newPage();
    await showCourse(mobile, []);
    await mobile.screenshot({ path: `${shots}/learn-phone.png` });
    await mobile.getByTestId("lesson-1.1").click();
    for (let i = 0; i < blankAt; i += 1) {
      const step = steps[i];
      if (step.kind === "concept" || step.kind === "review") await mobile.getByTestId("concept-continue").click();
      else if (step.kind === "recap") await mobile.getByTestId("recap-finish").click();
      else await answer(mobile, step, false);
    }
    await mobile.getByTestId("blank-question").waitFor();
    await mobile.getByTestId(`blank-${wrong}`).click();
    await mobile.getByTestId("check").click();
    await mobile.getByTestId("sheet-miss").waitFor();
    await mobile.screenshot({ path: `${shots}/blank-phone-wrong.png` });
    await mobile.getByTestId("continue").click();
    await mobile.getByTestId(`blank-${blank.answer}`).click();
    await mobile.getByTestId("check").click();
    await mobile.getByTestId("sheet-ok").waitFor();
    await mobile.screenshot({ path: `${shots}/blank-phone-right.png` });
    await phone.close();

    const stages = [
      ["1.1", []],
      ["2.3", ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2"]],
      ["3.4", ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2", "2.3", "3.1", "3.2", "3.3"]],
      ["4.4", ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2", "2.3", "3.1", "3.2", "3.3", "3.4", "4.1", "4.2", "4.3"]],
      ["5.4", ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2", "2.3", "3.1", "3.2", "3.3", "3.4", "4.1", "4.2", "4.3", "4.4", "5.1", "5.2", "5.3"]],
    ];
    const shot = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    const view = await shot.newPage();
    for (const [id, done] of stages) {
      await showCourse(view, done);
      await view.getByTestId(`lesson-${id}`).click();
      await view.getByTestId(`companion-stage-${id}`).first().waitFor();
      await view.screenshot({ path: `${shots}/companion-${id}.png` });
    }
    await shot.close();
    return { name: "round5-shots", ok: true, ms: 0, errors: [] };
  } catch (error) {
    return { name: "round5-shots", ok: false, ms: 0, errors: [String(error)] };
  } finally {
    await browser.close();
  }
}

const results = [];
for (const job of jobs) results.push(await job());
results.push(await captureHome());
results.push(await captureRound());
results.push(await captureRound3());
results.push(await captureRound5());
console.log(JSON.stringify(results, null, 2));
if (results.some((item) => !item.ok)) process.exit(1);
