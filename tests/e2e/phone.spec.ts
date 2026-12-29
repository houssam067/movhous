import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

test.skip(({ isMobile }) => !isMobile, "the phone design");

/** Draws one finger over the screen, as the browser gets it from a real one. */
async function swipe(page: Page, from: [number, number], to: [number, number]) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from[0] + ((to[0] - from[0]) * i) / 12, y: from[1] + ((to[1] - from[1]) * i) / 12 }] });
    await page.waitForTimeout(12);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("the menu is a sheet: a short pull leaves it, a long pull or Escape closes it", async ({ page }) => {
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  const trigger = page.getByRole("button", { name: "Open menu" });
  const menu = page.getByRole("dialog", { name: "Menu" });
  await trigger.click();
  await expect(menu).toBeVisible();
  await page.waitForTimeout(500);
  const box = (await menu.boundingBox())!;
  expect(Math.round(box.y + box.height)).toBe(page.viewportSize()!.height);
  await swipe(page, [200, box.y + 20], [200, box.y + 45]);
  await expect(menu).toBeVisible();
  await swipe(page, [200, box.y + 20], [200, box.y + 340]);
  await expect(menu).toBeHidden();
  await trigger.click();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("the header leaves while scrolling down and returns on the way up", async ({ page }) => {
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  const bottom = () => page.locator(".site-header").evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
  expect(await bottom()).toBe(56);
  await swipe(page, [200, 650], [200, 150]);
  await swipe(page, [200, 650], [200, 150]);
  await expect.poll(bottom).toBeLessThan(0);
  await swipe(page, [200, 300], [200, 440]);
  await expect.poll(bottom).toBe(56);
});

test("the details window closes when it is pulled down, back to the same page", async ({ page }) => {
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  await page.locator("article.card").nth(1).getByRole("link").click();
  const window = page.locator("dialog.title-window");
  await expect(window.getByRole("heading").first()).toBeVisible();
  await page.waitForTimeout(700);
  await swipe(page, [200, 120], [200, 520]);
  await expect(window).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/movies$/);
});

test("the tabs of a series stay in reach while its episodes scroll", async ({ page }) => {
  await page.goto("/en/tv/101");
  await page.waitForLoadState("networkidle");
  const tabs = page.getByRole("tablist");
  await page.evaluate(() => {
    const list = document.querySelector("[role=tablist]")!;
    window.scrollTo({ top: list.getBoundingClientRect().top + window.scrollY + 250, behavior: "instant" });
  });
  await expect(tabs).toBeInViewport({ ratio: 0.9 });
  await page.waitForTimeout(500);
  const top = () => tabs.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const before = await top();
  for (const name of ["Cast", "Videos", "Episodes"]) {
    const tab = page.getByRole("tab", { name });
    // A finger. Playwright's click would scroll to where the tabs are when they are not stuck.
    const box = (await tab.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await page.waitForTimeout(400);
    expect(await top(), name).toBe(before);
  }
});

test("nothing scrolls sideways, and what a finger presses is 44 pixels high", async ({ page }) => {
  for (const width of [360, 390, 430]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/en", "/en/movies", "/en/tv/101", "/en/calendar"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const found = await page.evaluate(() => ({
        over: document.documentElement.scrollWidth - window.innerWidth,
        low: [...document.querySelectorAll<HTMLElement>("main button, main select, header a, header button, footer li a, .bottom-nav a, .bottom-nav button")].filter((el) => el.checkVisibility() && !el.closest("dialog") && el.offsetHeight > 0 && el.offsetHeight < 44 && getComputedStyle(el, "::after").position !== "absolute").map((el) => el.outerHTML.slice(0, 120)),
        // The browser enlarges the page for a field with smaller letters.
        letters: [...document.querySelectorAll("select, input:not([type=hidden], [type=range], [type=checkbox])")].filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).length,
      }));
      expect(found, `${path} at ${width}`).toEqual({ over: 0, low: [], letters: 0 });
    }
  }
});

test("the site can be put on the home screen", async ({ page, request }) => {
  await page.goto("/en");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: "MOVhous", display: "standalone", start_url: "/" });
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  for (const { src } of manifest.icons) expect((await request.get(src)).headers()["content-type"]).toBe("image/png");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
});

test("two taps at a side of the film jump ten seconds, one tap does not", async ({ page }) => {
  await page.goto("/en/watch/movie/45745");
  const video = page.getByRole("region", { name: /Video player/ }).locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration), { timeout: 15_000 }).toBeGreaterThan(100);
  await video.evaluate((v: HTMLVideoElement) => { v.pause(); v.currentTime = 40; });
  const time = () => video.evaluate((v: HTMLVideoElement) => Math.round(v.currentTime));
  await expect.poll(time).toBe(40);
  const box = (await video.boundingBox())!;
  const tap = (share: number) => page.touchscreen.tap(box.x + box.width * share, box.y + box.height * 0.3);
  await tap(0.9);
  await page.waitForTimeout(600);
  expect(await time()).toBe(40);
  await tap(0.9);
  await tap(0.9);
  await expect.poll(time).toBe(50);
  await page.waitForTimeout(600);
  await tap(0.1);
  await tap(0.1);
  await expect.poll(time).toBe(40);
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
});
