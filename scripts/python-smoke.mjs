import { chromium, firefox, devices } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.env.SAGE_WEB_URL ?? "http://127.0.0.1:41731";
const shots = "/opt/cursor/artifacts";
mkdirSync(shots, { recursive: true });

function state(selected, skills) {
  const today = new Date();
  const lastActive = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    name: "",
    selectedCourse: selected,
    account: null,
    profile: { fullName: "", email: "", phone: "", cityState: "", educationOrOccupation: "", dateOfBirth: "", consent: false },
    skills,
  };
}

const marketing = {
  started: true,
  introduced: true,
  companionName: "Nila",
  completed: ["1.1", "1.2"],
  xp: 80,
  streak: 2,
  lastActive: new Date().toISOString().slice(0, 10),
  missed: [],
  stats: { "1.1": { correct: 8, asked: 10 } },
};

async function seed(page, selected, skills) {
  const payload = state(selected, skills);
  payload.skills["digital-marketing"].lastActive = payload.skills["digital-marketing"].lastActive || marketing.lastActive;
  await page.addInitScript((saved) => {
    localStorage.setItem("skillsetu.sage.opening.v1", "1");
    localStorage.setItem("skillsetu.sage.v1", JSON.stringify(saved));
  }, payload);
}

async function desktopFlow(browser) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seed(page, "digital-marketing", { "digital-marketing": marketing });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("course-path").waitFor();
  await page.getByTestId("switch-python").waitFor();
  await page.screenshot({ path: `${shots}/switch-desktop.png` });
  await page.getByTestId("switch-python").click();
  await page.getByTestId("egg-intro").waitFor();
  await page.getByTestId("companion-name").fill("Jal");
  await page.getByTestId("egg-continue").click();
  await page.getByTestId("course-path").waitFor();
  await page.getByTestId("lotus-stage-1.1").first().waitFor();
  await page.getByText("Meet Python · 51 sections").waitFor();
  await page.screenshot({ path: `${shots}/python-learn-desktop.png` });
  await page.screenshot({ path: `${shots}/lotus-1.1.png` });
  await page.getByTestId("quiz-1").click();
  await page.getByTestId("lesson-screen").waitFor();
  await page.screenshot({ path: `${shots}/python-check-desktop.png` });
  await page.getByTestId("lesson-back").click();
  await page.getByTestId("lesson-1.2").click();
  await page.getByTestId("concept-continue").click();
  await page.getByTestId("lesson-screen").waitFor();
  await page.getByText("Python Programming").first().waitFor();
  await page.screenshot({ path: `${shots}/python-question-desktop.png` });
  await page.getByTestId("option-1").click();
  await page.getByTestId("check").click();
  await page.getByTestId("sheet-miss").waitFor();
  await page.screenshot({ path: `${shots}/python-feedback-desktop.png` });
  await page.getByTestId("lesson-back").click();
  await page.getByTestId("switch-bar-digital-marketing").click();
  await page.getByTestId("companion-stage-1.3").first().waitFor();
  await page.getByText("XP 80").first().waitFor();
  await page.screenshot({ path: `${shots}/switch-back-desktop.png` });
  if (errors.length) throw new Error(errors.join("\n"));
  await page.context().close();
}

async function phoneFlow(browser) {
  const page = await (await browser.newContext({ ...devices["iPhone 13"] })).newPage();
  await seed(page, "python", {
    "digital-marketing": marketing,
    python: { started: true, introduced: true, companionName: "Jal", completed: ["1.1"], xp: 30, streak: 1, lastActive: marketing.lastActive, missed: [], stats: {} },
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("course-path").waitFor();
  await page.getByTestId("switch-bar-python").waitFor();
  await page.screenshot({ path: `${shots}/python-learn-phone.png` });
  await page.getByTestId("lesson-1.2").click();
  await page.getByTestId("concept-continue").click();
  await page.getByTestId("lesson-screen").waitFor();
  await page.screenshot({ path: `${shots}/python-question-phone.png` });
  await page.context().close();
}

async function blankSlot(browser) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await seed(page, "python", {
    "digital-marketing": marketing,
    python: { started: true, introduced: true, companionName: "Jal", completed: [], xp: 0, streak: 1, lastActive: marketing.lastActive, lastLessonId: "1.1", lastStep: 5, missed: [], stats: {} },
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("continue-learning").click();
  await page.getByTestId("lesson-screen").waitFor();
  await page.screenshot({ path: `${shots}/python-blank-desktop.png` });
  await page.context().close();
}

async function lotusLatest(browser) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await seed(page, "python", {
    "digital-marketing": marketing,
    python: { started: true, introduced: true, companionName: "Jal", completed: ["1.1", "1.2", "1.3", "1.4", "2.1", "2.2"], xp: 120, streak: 2, lastActive: marketing.lastActive, missed: [], stats: {} },
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("lotus-stage-2.3").first().waitFor();
  await page.screenshot({ path: `${shots}/lotus-2.3.png` });
  await page.context().close();
}

async function firefoxSmoke(browser) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await seed(page, "digital-marketing", { "digital-marketing": marketing });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.getByTestId("switch-python").click();
  await page.getByTestId("egg-intro").waitFor();
  await page.getByTestId("switch-bar-digital-marketing").click();
  await page.getByText("XP 80").first().waitFor();
  if (errors.length) throw new Error(errors.join("\n"));
  await page.context().close();
}

const chromiumBrowser = await chromium.launch();
await desktopFlow(chromiumBrowser);
await phoneFlow(chromiumBrowser);
await blankSlot(chromiumBrowser);
await lotusLatest(chromiumBrowser);
await chromiumBrowser.close();
const firefoxBrowser = await firefox.launch();
await firefoxSmoke(firefoxBrowser);
await firefoxBrowser.close();
console.log("python smoke ok");
