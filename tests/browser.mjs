import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390, 320, 768, 1080]) {
    const context = await browser.newContext({
      viewport: { width, height: 950 },
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on("pageerror", (e) => console.log(e));
    await context.route("**/api/**", (route) => route.abort());
    await page.goto("http://127.0.0.1:4192/");
    await page.waitForSelector("h1");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "/tmp/daymark-" + width + ".png",
      fullPage: true,
    });
    assert.equal(width, await page.evaluate(() => document.body.scrollWidth));
    if (width === 1440 || width === 390) {
      const click = (name) =>
        page.getByRole("button", { name, exact: true }).first().click();
      const nav = async (name) => {
        if (width < 1081) await click("Navigation");
        await page.locator("nav").getByText(name, { exact: true }).click();
      };
      await click("Sample plan");
      await click("Clear all");
      await nav("Goals");
      await click("Add goal");
      await page.getByLabel("Goal name").fill("Write a book");
      await page.getByLabel("Milestones").fill("Outline\nDraft");
      await click("Save");
      await page.getByText("Outline").click();
      await click("Add task");
      await page.getByLabel("Task name").fill("Research");
      await page.getByLabel("Top 3 priority").check();
      await click("Save");
      await click("Complete Research");
      await page.getByText("67%").waitFor();
      await nav("Habits");
      await click("Add habit");
      await page.getByLabel("Habit name").fill("Swim");
      await click("Save");
      await page.locator('button[aria-label^="Swim "]:enabled').first().click();
      await nav("Night routine");
      await page.getByLabel("What went well?").fill("Focus");
      await nav("Focus timer");
      await click("Start");
      await click("Pause");
      await nav("Calendar");
      await click("Next");
      await click("Previous");
      await nav("Year in pixels");
      await page.locator(".s3.pixel").first().waitFor();
      await nav("Settings");
      const download = page.waitForEvent("download");
      await click("Export backup");
      const saved = await (await download).path();
      await click("Clear planner");
      await click("Clear all");
      await nav("Settings");
      await page.locator('input[type="file"]').last().setInputFiles(saved);
      await click("Restore");
      await page.getByText("Research", { exact: true }).first().waitFor();
      await page.evaluate(() => navigator.serviceWorker.ready);
      await context.setOffline(true);
      await page.reload();
      await page.getByText("Research", { exact: true }).first().waitFor();
      await nav("Night routine");
      assert.equal(
        await page.getByLabel("What went well?").inputValue(),
        "Focus",
      );
      console.log("flows + offline OK");
    }
    await context.close();
  }
} finally {
  await browser.close();
}
