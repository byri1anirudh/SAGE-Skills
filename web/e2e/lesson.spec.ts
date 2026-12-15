import { expect, test } from "@playwright/test";

test("a new learner signs up, finishes a lesson, and sees XP on the league", async ({ page }) => {
  const email = `e2e.${Date.now()}@example.com`;
  await page.goto("/learn");
  await page.getByTestId("ob-start").click();
  await page.getByTestId("ob-continue").click();
  await page.locator(".choices .card").first().click();
  await page.getByTestId("ob-continue").click();
  await page.getByTestId("daily-10").click();
  await page.getByTestId("ob-continue").click();
  await page.getByTestId("ob-name").fill("Asha");
  await page.getByTestId("ob-account").click();
  await page.getByTestId("ob-email").fill(email);
  await page.getByTestId("ob-password").fill("LearnFree1!");
  await page.getByTestId("ob-age").check();
  await page.getByTestId("ob-register").click();
  await expect(page.getByTestId("view-home")).toBeVisible();

  await page.getByTestId("node-0-0").click();
  await page.getByTestId("start-lesson").click();
  await expect(page.getByTestId("lesson-screen")).toBeVisible();

  await page.getByTestId("option-1").click();
  await page.getByTestId("check").click();
  await expect(page.getByTestId("sheet-wrong")).toBeVisible();
  await expect(page.getByTestId("lesson-hearts")).toHaveText("4");
  await page.getByTestId("continue").click();
  await expect(page.getByTestId("check")).toBeVisible();

  for (let guard = 0; guard < 12; guard++) {
    await Promise.race([
      page.getByTestId("check").waitFor({ state: "visible" }),
      page.getByTestId("complete-screen").waitFor(),
    ]);
    if (await page.getByTestId("complete-screen").count()) break;
    const kind = await page.locator("[data-testid^=exercise-]").getAttribute("data-testid");
    if (kind === "exercise-mcq") await page.getByTestId("option-0").click();
    else if (kind === "exercise-fill") await page.getByTestId("chip-conversion rate").click();
    else if (kind === "exercise-order") {
      for (const item of ["Awareness", "Interest", "Desire", "Action"]) await page.getByTestId(`order-${item}`).click();
    } else if (kind === "exercise-spot") await page.getByTestId("spot-caption").click();
    else if (kind === "exercise-headline") await page.getByTestId("write").fill("Digital Marketing Course");
    else if (kind === "exercise-meta") await page.getByTestId("write").fill("Digital Marketing Course in Chennai | SES Academy");
    else throw new Error(`unexpected exercise ${kind}`);
    await page.getByTestId("check").click();
    await page.getByTestId("continue").waitFor();
    await expect(page.getByTestId("sheet-wrong")).toHaveCount(0);
    await page.getByTestId("continue").click();
  }

  await expect(page.getByTestId("xp-earned")).toHaveText("10");
  await page.getByTestId("complete-continue").click();
  await expect(page.getByTestId("xp-count")).toHaveText("10");
  await expect(page.getByTestId("streak-count")).toHaveText("1");

  await page.getByTestId("tab-leaderboard").click();
  await expect(page.getByTestId("me-row")).toContainText("10 XP");
});
