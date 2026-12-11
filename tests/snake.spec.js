import { test, expect } from "@playwright/test";

const menu = page => page.getByTestId("screen-menu");

async function toMenu(page) {
  await page.goto("/");
  await expect(menu(page)).toBeVisible({ timeout: 5000 });
}

async function startLevel(page, level = "medium") {
  await toMenu(page);
  await page.getByTestId("item-play").click();
  await expect(page.getByTestId("screen-levels")).toBeVisible();
  await page.getByTestId(`item-level-${level}`).click();
}

test("boot screen leads to the main menu", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("screen-boot")).toBeVisible();
  await expect(menu(page)).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId("item-play")).toHaveAttribute("aria-current", "true");
});

test("any key skips the boot screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("screen-boot")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(menu(page)).toBeVisible();
});

test("menus are keyboard driven (arrows, WASD, Enter, Escape)", async ({ page }) => {
  await toMenu(page);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("item-leaderboard")).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("KeyW");
  await expect(page.getByTestId("item-play")).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("screen-levels")).toBeVisible();
  await expect(page.getByTestId("item-level-medium")).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeVisible();
});

test("macOS shortcuts with ⌘ are not swallowed", async ({ page }) => {
  await toMenu(page);
  await page.keyboard.press("Meta+ArrowDown");
  await expect(page.getByTestId("item-play")).toHaveAttribute("aria-current", "true");
});

test("selecting a level counts down and starts the game", async ({ page }) => {
  await startLevel(page, "low");
  await expect(page.getByTestId("countdown")).toBeVisible();
  await expect(page.getByTestId("score")).toHaveText("0000");
});

test("pause and resume from the keyboard", async ({ page }) => {
  await startLevel(page, "low");
  await page.keyboard.press("KeyP");
  await expect(page.getByTestId("screen-paused")).toBeVisible();
  await page.keyboard.press("KeyP");
  await expect(page.getByTestId("screen-paused")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("screen-paused")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("screen-paused")).toBeHidden();
});

test("soft keys pause and resume", async ({ page }) => {
  await startLevel(page, "low");
  await page.getByTestId("soft-right").dispatchEvent("pointerdown");
  await expect(page.getByTestId("screen-paused")).toBeVisible();
  await page.getByTestId("soft-left").dispatchEvent("pointerdown");
  await expect(page.getByTestId("screen-paused")).toBeHidden();
});

test("leaderboard during a game pauses and returns to the pause menu", async ({ page }) => {
  await startLevel(page, "low");
  await page.keyboard.press("KeyL");
  await expect(page.getByTestId("screen-leaderboard")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("screen-paused")).toBeVisible();
});

test("direction pad: the whole pad is a target and sliding changes direction", async ({ page }) => {
  await startLevel(page);
  const pad = page.getByTestId("rocker");
  const box = await pad.boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  // Press near the top edge, well away from the arrow glyph.
  await page.mouse.move(cx - box.width * 0.2, cy - box.height * 0.4);
  await page.mouse.down();
  await expect(pad).toHaveClass(/tilt-up/);
  // Slide round to the left without lifting.
  await page.mouse.move(cx - box.width * 0.42, cy + box.height * 0.05, { steps: 4 });
  await expect(pad).toHaveClass(/tilt-left/);
  await page.mouse.up();
  await expect(pad).not.toHaveClass(/tilt-left/);
  await expect(page.getByTestId("score")).toHaveText("0000");
});

test("direction pad centre is OK (pauses the game)", async ({ page }) => {
  await startLevel(page, "low");
  await page.getByTestId("rocker").click();
  await expect(page.getByTestId("screen-paused")).toBeVisible();
});

test("hitting the wall shows game over with retry options", async ({ page }) => {
  await startLevel(page, "high");
  await expect(page.getByTestId("screen-over")).toBeVisible({ timeout: 12000 });
  await expect(page.getByTestId("final-score")).toHaveText(/^\d{4}$/);
  await page.getByTestId("item-again").click();
  await expect(page.getByTestId("screen-over")).toBeHidden();
  await expect(page.getByTestId("score")).toHaveText("0000");
});

test("settings change the screen theme", async ({ page }) => {
  await toMenu(page);
  await page.getByTestId("item-settings").click();
  await expect(page.getByTestId("screen-settings")).toBeVisible();
  const lcd = page.locator(".lcd");
  await expect(lcd).toHaveClass(/theme-classic/);
  await page.getByTestId("item-theme").click();
  await expect(lcd).toHaveClass(/theme-amber/);
});

test("the whole phone fits on screen", async ({ page }) => {
  await toMenu(page);
  const box = await page.locator(".phone").boundingBox();
  const vp = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
  expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
});
