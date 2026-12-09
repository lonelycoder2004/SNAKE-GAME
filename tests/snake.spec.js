const { test, expect } = require("@playwright/test");

async function selectLevel(page, level = "medium") {
  await page.goto("/");
  await expect(page.locator("#main-menu")).toBeVisible({ timeout: 3000 });
  await page.locator("#menu-play").click();
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });
  await expect(page.locator("#game-over-leaderboard-button")).toBeVisible();
  await page.locator(`[data-level="${level}"]`).click();
}

test("boot screen leads to the Nokia main menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#boot-screen")).toBeVisible();
  await expect(page.locator("#main-menu")).toBeVisible({ timeout: 3000 });
  await expect(page.locator("#menu-play")).toHaveClass(/selected/);
  await expect(page.locator("#menu-leaderboard")).toBeVisible();
  await page.locator("#menu-play").click();
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });
  await expect(page.locator('[data-level="medium"]')).toHaveClass(/selected/);
  await expect(page.locator("#game-over-title")).toBeHidden();
  await expect(page.locator("#game-over-score")).toBeHidden();
  await expect(page.locator("#game-over-high")).toBeHidden();
  await expect(page.locator("#game-over-leaderboard-button")).toBeVisible();
});

test("main menu and difficulty can be controlled with keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#main-menu")).toBeVisible({ timeout: 3000 });
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#menu-leaderboard")).toHaveClass(/selected/);
  await page.keyboard.press("ArrowUp");
  await expect(page.locator("#menu-play")).toHaveClass(/selected/);
  await page.keyboard.press("Enter");
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });

  await expect(page.locator('[data-level="medium"]')).toHaveClass(/selected/);

  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-level="high"]')).toHaveClass(/selected/);

  await page.keyboard.press("ArrowUp");
  await expect(page.locator('[data-level="medium"]')).toHaveClass(/selected/);

  await page.keyboard.press("ArrowUp");
  await expect(page.locator('[data-level="low"]')).toHaveClass(/selected/);

  await page.keyboard.press("Enter");
  await expect(page.locator("#difficulty")).toBeHidden();
  await expect(page.locator("#message")).toHaveText("PRESS START");
});

test("selecting a difficulty changes the menu and keeps the game ready", async ({ page }) => {
  await selectLevel(page, "high");
  await expect(page.locator("#difficulty")).toBeHidden();
  await expect(page.locator("#message")).toHaveText("PRESS START");
  await expect(page.locator("#start")).toBeVisible();
  await expect(page.locator("#pause")).toBeHidden();
});

test("leaderboard icon is on the difficulty screen, not during gameplay", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#main-menu")).toBeVisible({ timeout: 3000 });
  await page.locator("#menu-play").click();
  await expect(page.locator("#difficulty")).toBeVisible({ timeout: 3000 });
  await expect(page.locator("#game-over-leaderboard-button")).toBeVisible();

  await page.locator("#game-over-leaderboard-button").click();
  await expect(page.locator("#leaderboard")).toBeVisible();
  await page.locator("#leaderboard-back").click();
  await expect(page.locator("#difficulty")).toBeVisible();

  await page.locator('[data-level="medium"]').click();
  await page.locator("#start").click();
  await expect(page.locator("#game-over-leaderboard-button")).toBeHidden();
});

test("start, pause and resume work", async ({ page }) => {
  await selectLevel(page, "low");
  await page.locator("#start").click();
  await expect(page.locator("#start")).toBeHidden();
  await expect(page.locator("#pause")).toHaveText("PAUSE");

  await page.locator("#pause").click();
  await expect(page.locator("#pause")).toHaveText("RESUME");
  await expect(page.locator("#message")).toHaveText("PAUSED");

  await page.locator("#pause").click();
  await expect(page.locator("#pause")).toHaveText("PAUSE");
  await page.locator("#pause").click();
  await expect(page.locator("#pause")).toHaveText("RESUME");
  await expect(page.locator("#message")).toHaveText("PAUSED");
});

test("gameplay leaderboard pauses and resumes the current game", async ({ page }) => {
  await selectLevel(page, "low");
  await page.locator("#start").click();

  await expect(page.locator("#game-over-leaderboard-button")).toBeHidden();
  await page.keyboard.press("l");
  await expect(page.locator("#leaderboard")).toBeVisible();
  await expect(page.locator("#pause")).toHaveText("RESUME");
  await expect(page.locator("#message")).toHaveText("PAUSED");

  await page.locator("#leaderboard-back").click();
  await expect(page.locator("#leaderboard")).toBeHidden();
  await expect(page.locator("#pause")).toHaveText("PAUSE");
  await expect(page.locator("#message")).toBeHidden();

  await page.keyboard.press("l");
  await expect(page.locator("#leaderboard")).toBeVisible();
  await expect(page.locator("#pause")).toHaveText("RESUME");

  await page.keyboard.press("Escape");
  await expect(page.locator("#leaderboard")).toBeHidden();
  await expect(page.locator("#pause")).toHaveText("PAUSE");
});

test("keyboard controls do not crash the game", async ({ page }) => {
  await selectLevel(page);
  await page.locator("#start").click();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#score")).toHaveText("0000");
});

test("touch d-pad controls are available and clickable", async ({ page }) => {
  await selectLevel(page);
  await page.locator("#start").click();

  for (const direction of ["up", "left", "down", "right"]) {
    await expect(page.locator(`[data-dir="${direction}"]`)).toBeVisible();
    await page.locator(`[data-dir="${direction}"]`).dispatchEvent("pointerdown");
  }

  await expect(page.locator("#pause")).toHaveText("PAUSE");
});

test("game over asks for difficulty again before the next game", async ({ page }) => {
  await selectLevel(page, "high");
  await page.locator("#start").click();

  await page.waitForTimeout(1800);
  await expect(page.locator("#difficulty")).toBeVisible();
  await expect(page.locator("#game-over-title")).toBeVisible();
  await expect(page.locator("#game-over-score")).toBeVisible();
  await expect(page.locator("#game-over-high")).toBeVisible();
  await expect(page.locator("#start")).toHaveText("START");
  await expect(page.locator("#game-over-title")).toHaveText("GAME OVER");
  await expect(page.locator("#final-score")).toHaveText(/^\d{4}$/);
  await expect(page.locator("#final-high-score")).toHaveText(/^\d{4}$/);
  await expect(page.locator("#game-over-leaderboard-button")).toBeVisible();

  await page.locator('[data-level="low"]').click();
  await expect(page.locator("#difficulty")).toBeHidden();
  await expect(page.locator("#message")).toHaveText("PRESS START");

  await page.locator("#start").click();
  await expect(page.locator("#start")).toBeHidden();
  await expect(page.locator("#pause")).toHaveText("PAUSE");
  await expect(page.locator("#score")).toHaveText("0000");
});
