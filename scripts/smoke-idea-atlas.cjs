// Run with LifeOS running locally and CHROME_PATH set to a Chromium executable.
// Uses an isolated, temporary browser context and no account.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
  });
  try {
    const page = await browser.newPage();
    await page.goto("http://localhost:3000/atlas");
    const frame = page.frameLocator('iframe[title="Idea atlas"]');
    const input = page.getByLabel("New idea", { exact: true });
    const add = async (text) => {
      await input.fill(text);
      await page
        .getByRole("button", { name: "Save idea", exact: true })
        .click();
      await frame.locator("h2").filter({ hasText: text }).first().waitFor();
    };
    const first = "Telescope workshop";
    const second = "Telescope materials";
    await add(first);
    await add(second);
    const matches = frame.getByRole("button", { name: first, exact: true });
    await matches.waitFor();
    assert.equal(await matches.count(), 1);
    await page.reload();
    await matches.waitFor();
    await add("Telescope <img src=x> demo");
    assert.equal(await frame.locator("img").count(), 0);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
