import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Notes the first and last frame of every animation that code starts. */
const record = (page: Page) => page.addInitScript(() => {
  const played: { target: string; first: string; last: string }[] = [];
  (window as never as { __played: unknown }).__played = played;
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    if (Array.isArray(frames)) played.push({ target: this.parentElement?.className ?? "", first: String(frames[0].transform), last: String(frames.at(-1)!.transform) });
    return animate.call(this, frames, options);
  };
});
const windowMoves = (page: Page) => page.evaluate(() => (window as never as { __played: { target: string; first: string; last: string }[] }).__played.filter((p) => p.target.includes("title-window")));
/** Movement that is under way. A plain fade is not movement. */
const running = (page: Page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && Number(a.effect?.getComputedTiming().duration) > 1 && (a.effect as KeyframeEffect).getKeyframes().some((k) => ["transform", "translate", "scale", "rotate"].some((name) => name in k))).map((a) => `${(a as CSSAnimation).animationName} ${((a.effect as KeyframeEffect).target as Element).className}`));

test("the details window grows out of its poster and returns to it", async ({ page }) => {
  await record(page);
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  await page.locator("article.card").nth(1).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const place = await page.evaluate(() => window.scrollY);
  expect(place).toBeGreaterThan(0);
  await page.locator("article.card").nth(1).getByRole("link").click();
  const details = page.locator("dialog.title-window");
  await expect(details).toBeVisible();
  await expect.poll(async () => (await windowMoves(page)).at(0)?.first).toMatch(/translate\(.+\) scale\(0\.\d+\)/);
  expect((await windowMoves(page)).at(0)!.last).toBe("none");
  expect(await page.evaluate(() => window.scrollY)).toBe(place);
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  expect((await windowMoves(page)).at(-1)!.last).toMatch(/scale\(0\.\d+\)/);

  // Closed again before it has finished opening, it still finds its way back.
  await page.locator("article.card").nth(1).getByRole("link").click();
  await expect(details).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(details).toBeHidden();
  expect((await windowMoves(page)).at(-1)!.last).toMatch(/scale\(0\.\d+\)/);
});

test("the hero and its details window never claim the same scene", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no More info button in the hero");
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  await page.locator("main").getByRole("link", { name: /^More info/ }).first().click();
  const details = page.locator("dialog.title-window");
  await expect(details.getByRole("link", { name: "Trailer", exact: true }).first()).toBeVisible();
  // The rotation waits while the window covers it.
  await expect(page.locator(".hero-progress").first()).toHaveCSS("animation-play-state", "paused");
  await details.getByRole("link", { name: "Trailer", exact: true }).first().click();
  await expect(page.locator("[data-status]")).toBeVisible();
});

test("arrows and keys leave whole posters in a row", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch screens swipe instead");
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  const row = page.getByRole("region", { name: "Trending Now" });
  await row.scrollIntoViewIfNeeded();
  const cards = row.locator("article.card");
  const margin = await row.locator(".rail-scroll").evaluate((el) => parseFloat(getComputedStyle(el).scrollPaddingLeft));
  const starts = () => cards.evaluateAll((all) => all.map((c) => c.getBoundingClientRect().left));
  await row.getByRole("button", { name: /forward/ }).click();
  await expect.poll(async () => { const s = await starts(); return s[0] < 0 && s.some((x) => Math.abs(x - margin) < 2); }).toBe(true);

  await cards.first().getByRole("link").first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(cards.nth(1).getByRole("link").first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(cards.last().getByRole("link").first()).toBeFocused();
  await expect(cards.last()).toBeInViewport({ ratio: 0.9 });
});

test("leaving the theater returns to the same place", async ({ page }) => {
  await page.goto("/en/movie/101");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo({ top: 150, behavior: "instant" }));
  // The place at the press counts: Playwright may scroll a little to reach the button.
  await page.evaluate(() => addEventListener("click", () => sessionStorage.setItem("place", String(Math.round(window.scrollY))), { capture: true, once: true }));
  const trailer = page.locator("main").getByRole("link", { name: "Trailer", exact: true }).first();
  await page.waitForTimeout(900); // The buttons have come in by then.
  await trailer.click();
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  const place = await page.evaluate(() => Number(sessionStorage.getItem("place")));
  expect(place).toBeGreaterThan(100);
  await page.getByRole("link", { name: "Leave the theater" }).click();
  await expect(page).toHaveURL(/\/en\/movie\/101/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(place);

  // Opened directly there is nowhere to go back to, so the way out is the title's own page.
  await page.goto("/en/theater/movie/101");
  await page.getByRole("link", { name: "Leave the theater" }).click();
  await expect(page).toHaveURL(/\/en\/movie\/101/);
});

test("saving is celebrated once, by the click that did it", async ({ page }) => {
  await page.goto("/en/movie/101");
  await page.waitForLoadState("networkidle");
  const save = page.locator("main").getByRole("button", { name: "My List", exact: true }).first();
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(save).toHaveClass(/just-saved/);
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(save).not.toHaveClass(/just-saved/);
});

test("reduced motion: nothing moves, everything works", async ({ page }) => {
  await record(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  expect(await running(page)).toEqual([]);
  await expect(page.locator("[data-reveal]")).toHaveCount(0);
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  await page.locator("article.card").first().getByRole("link").click();
  await expect(page.locator("dialog.title-window")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.title-window")).toBeHidden();
  expect(await windowMoves(page)).toEqual([]);
});
