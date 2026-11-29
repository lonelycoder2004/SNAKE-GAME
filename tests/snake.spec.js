const { test, expect } = require("@playwright/test");

test("boot screen leads to difficulty selection", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#boot-screen")).toBeVisible();
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });
  await expect(page.locator('[data-level="medium"]')).toHaveClass(/selected/);
});

test("selecting a difficulty changes the menu and keeps the game ready", async ({ page }) => {
  await page.goto("/");
  const high = page.locator('[data-level="high"]');

  await expect(high).toBeVisible({ timeout: 3000 });
  await high.click();

  await expect(page.locator("#difficulty")).toBeHidden();
  await expect(page.locator("#message")).toHaveText("PRESS START");
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator("#pause")).toBeHidden();
});

test("start, pause and resume work", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });

  await page.locator('[data-level="low"]').click();
  await page.locator("#start").click();

  await expect(page.locator("#start")).toBeHidden();
  await expect(page.locator("#pause")).toHaveText("PAUSE");

  // Pause immediately so the test is independent of game speed and wall timing.
  await page.locator("#pause").click();
  await expect(page.locator("#pause")).toHaveText("RESUME");
  await expect(page.locator("#message")).toHaveText("PAUSED");

  await page.locator("#pause").click();
  await expect(page.locator("#pause")).toHaveText("PAUSE");
  await expect(page.locator("#message")).toBeHidden();
});

test("keyboard controls do not crash the game", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });

  await page.locator('[data-level="medium"]').click();
  await page.locator("#start").click();

  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");

  await expect(page.locator("#score")).toHaveText("0000");
});
