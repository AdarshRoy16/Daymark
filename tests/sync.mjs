import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const browser = await chromium.launch({ channel: "chrome" });
const origin = "http://127.0.0.1:4192/";
const ready = async (page) => {
  await page.goto(origin);
  await page.getByText("Settings", { exact: true }).click();
};
try {
  const a = await browser.newPage(),
    b = await browser.newPage();
  await ready(a);
  await a.getByText("Synced", { exact: true }).waitFor({ timeout: 6000 });
  await ready(b);
  b.on("dialog", (d) => d.accept());
  await b.getByText("Use Mac copy").click({ timeout: 6000 });
  await b.getByText("Synced", { exact: true }).waitFor();
  await b.context().setOffline(true);
  await b.getByLabel("First name").fill("OfflineName");
  await b.getByLabel("First name").blur();
  await a.getByText("Overview", { exact: true }).first().click();
  await a.getByLabel("Complete Morning run").click();
  await a.waitForTimeout(1500);
  await b.context().setOffline(false);
  await b.waitForFunction(
    () => !JSON.parse(localStorage["daymark.v1"]).tasks[0].done,
    null,
    { timeout: 14000 },
  );
  await a.waitForFunction(
    () => JSON.parse(localStorage["daymark.v1"]).name === "OfflineName",
    null,
    { timeout: 14000 },
  );
  assert.equal(await b.getByLabel("First name").inputValue(), "OfflineName");
  console.log("Two-way offline edits reconciled");
} finally {
  await browser.close();
}
