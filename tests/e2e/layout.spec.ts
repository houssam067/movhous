import { expect, test } from "./fixtures";

test("action buttons keep their label on one line in both languages", async ({ page }) => {
  for (const [path, width] of [["/en/movie/101", 390], ["/ar/movie/101", 390], ["/ar/movie/101", 768]] as const) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(path);
    const buttons = page.locator("main").first().getByRole("button", { name: /my list|قائمتي|favor|المفضلة|share|مشاركة/i });
    await expect(buttons.nth(2)).toBeVisible();
    const heights = await buttons.evaluateAll((all) => all.map((el) => el.getBoundingClientRect().height).filter(Boolean));
    expect(heights.length).toBeGreaterThan(1);
    expect(Math.max(...heights), `${path} at ${width}`).toBeLessThanOrEqual(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("a phone held sideways shows the title and its main button at once", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/en");
  await expect(page.locator("main h2").first()).toBeInViewport();
  await expect(page.getByRole("link", { name: /^Watch / }).first()).toBeInViewport({ ratio: 1 });
});

test("what the keyboard reaches on a phone is not under the bottom bar", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // no smooth scrolling, so the place is final at once
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/trending");
  const bar = page.locator(".bottom-nav");
  await expect(bar).toBeVisible();
  const top = (await bar.boundingBox())!.y;
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    await expect.poll(() => page.evaluate(() => { const el = document.activeElement!; return el.closest("article") ? el.getBoundingClientRect().bottom : 0; })).toBeLessThanOrEqual(top);
  }
});

test("slow data moves the page to the top for a new page, but not for the details window", async ({ page }) => {
  await page.route(/_rsc=/, async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    await route.continue().catch(() => {});
  });
  await page.goto("/en/movies");
  const card = page.locator("article.card").nth(14);
  await card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const before = await page.evaluate(() => {
    const notes = window as never as { lowest: number };
    notes.lowest = window.scrollY;
    addEventListener("scroll", () => { notes.lowest = Math.min(notes.lowest, window.scrollY); });
    return window.scrollY;
  });
  expect(before).toBeGreaterThan(300);
  const box = (await card.boundingBox())!; // the mouse itself: a click by locator may scroll on its own
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 3);
  await expect(page.locator("dialog.title-window h2").first()).toBeVisible();
  expect(await page.evaluate(() => (window as never as { lowest: number }).lowest)).toBeGreaterThan(before - 60);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog.title-window")).toBeHidden();
  await page.getByRole("contentinfo").getByRole("link", { name: /about/i }).click();
  await expect(page).toHaveURL(/about/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});
