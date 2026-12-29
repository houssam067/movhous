import type { Page } from "@playwright/test";
import { expect as base, test } from "./fixtures";

/** A film has to be fetched before anything can be seen of it. */
const expect = base.configure({ timeout: 15_000 });

const player = (page: Page) => page.getByRole("region", { name: /Video player/ });
const at = (page: Page) => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.currentTime);
const jump = (page: Page, to: number) => player(page).locator("video").evaluate((v: HTMLVideoElement, t) => { v.currentTime = t; }, to);
const paused = (page: Page) => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.paused);

async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect.poll(() => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(100);
  await expect(player(page).getByRole("button", { name: /^(Play|Pause)$/ }).first()).toBeVisible();
}
async function play(page: Page) {
  if (await paused(page)) await page.keyboard.press("k");
  await expect.poll(() => paused(page)).toBe(false);
}
/** Stops the film where it is, so that a slow test does not run past the line it looks for. */
const stop = (page: Page) => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.pause());
/** On a phone the controls hide on their own, and a tap on the film brings them back. */
async function openMenu(page: Page, name: string | RegExp) {
  const button = player(page).getByRole("button", { name, exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(player(page).getByRole("button", { name: "Close" })).toBeVisible();
}

test.describe.configure({ timeout: 60_000 });

test("a film plays, and the site remembers the place", async ({ page }) => {
  await page.goto("/en/movie/45745");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Watch Movie" }).click();
  await expect(page).toHaveURL(/\/en\/watch\/movie\/45745/);
  // Whoever pressed "Watch Movie" does not have to press again.
  await expect.poll(() => at(page)).toBeGreaterThan(0.5);
  await jump(page, 60);
  await expect.poll(() => at(page)).toBeGreaterThan(60);
  await page.goto("/en");
  const card = page.getByRole("link", { name: /^Continue Glass Parade 45745/ });
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.getByText(/Picked up at 1:0\d/)).toBeVisible();
  await expect.poll(() => at(page)).toBeGreaterThan(59);
  await page.getByRole("button", { name: "Start over" }).click();
  await expect.poll(() => at(page)).toBeLessThan(20);
});

test("keys: play, skip, sound", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await play(page);
  await page.keyboard.press("k");
  await expect.poll(() => paused(page)).toBe(true);
  const before = await at(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => at(page)).toBeCloseTo(before + 10, 0);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => at(page)).toBeCloseTo(before, 0);
  await page.keyboard.press("m");
  await expect.poll(() => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
});

test("full screen on and off", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.getAttribute("aria-label"))).toMatch(/Video player/);
  await page.keyboard.press("f");
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
});

test("the position can be set with the slider", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await stop(page);
  const slider = player(page).getByRole("slider", { name: "Position in the film" });
  await slider.fill("90");
  await expect.poll(() => at(page)).toBe(90);
  await expect(slider).toHaveAttribute("aria-valuetext", "1:30 of 2:10");
});

test("Arabic subtitles run from right to left, and English ones from left to right", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  const lines = page.locator("[data-subtitles]");
  await stop(page);
  await jump(page, 110);
  await expect(lines).toHaveCount(0);
  await openMenu(page, "Subtitles");
  await expect(player(page).getByRole("group", { name: "Language" }).getByRole("button")).toHaveText(["Off", "Arabic", "English"]);
  await player(page).getByRole("button", { name: "Arabic" }).click();
  await expect(lines).toHaveText("هذا النصل له ماض مظلم.");
  await expect(lines).toHaveAttribute("dir", "rtl");
  await expect(lines).toHaveAttribute("lang", "ar");
  await player(page).getByRole("button", { name: "English" }).click();
  await expect(lines).toHaveText("This blade has a dark past.");
  await expect(lines).toHaveAttribute("dir", "ltr");
  // They follow the film.
  await jump(page, 1);
  await expect(lines).toHaveCount(0);
  await jump(page, 110);
  await expect(lines).toHaveText("This blade has a dark past.");
  await player(page).getByRole("button", { name: "Off" }).click();
  await expect(lines).toHaveCount(0);
});

test("the subtitles and the controls do not cover each other", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await stop(page);
  await jump(page, 110);
  await page.keyboard.press("c");
  await player(page).locator("video").hover({ position: { x: 5, y: 5 } });
  for (const [size, position] of [["medium", "bottom"], ["large", "bottom"], ["large", "top"]]) {
    await page.evaluate(([subtitleSize, subtitlePosition]) => {
      const key = "rideau:player:v1";
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? "{}"), subtitleSize, subtitlePosition }));
      window.dispatchEvent(new StorageEvent("storage", { key }));
    }, [size, position]);
    await expect(player(page).getByRole("button", { name: "Play", exact: true }).filter({ visible: true }).first()).toBeVisible();
    // The bar moves for a moment when the place changes.
    await expect.poll(async () => {
      const text = (await page.locator("[data-subtitles]").boundingBox())!;
      const controls = await player(page).locator("button, input").filter({ visible: true }).evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).map(({ top, bottom }) => ({ top, bottom })));
      return controls.filter((c) => text.y + text.height > c.top + 1 && text.y < c.bottom - 1).length;
    }).toBe(0);
  }
});

test("a language without a file is never offered", async ({ page }) => {
  await ready(page, "/en/watch/tv/33050/1/1");
  await openMenu(page, "Subtitles");
  await expect(player(page).getByRole("group", { name: "Language" }).getByRole("button")).toHaveText(["Off", "English"]);
  await expect(player(page).getByText("Arabic subtitles are not available for this title.")).toBeVisible();
  await page.goto("/en/watch/movie/961");
  await expect(page.getByText("Arabic and English subtitles are not available for this title.").first()).toBeVisible();
});

test("speed and quality change without losing the place, and are remembered", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await jump(page, 50);
  await openMenu(page, /^Quality/);
  await player(page).getByRole("button", { name: /^1\.5/ }).click();
  await player(page).getByRole("button", { name: "240p" }).click();
  await expect(player(page).locator("video")).toHaveAttribute("src", /240p/);
  await expect.poll(() => at(page)).toBeGreaterThanOrEqual(50);
  await page.reload();
  await expect(player(page).locator("video")).toHaveAttribute("src", /240p/);
  await expect.poll(() => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.playbackRate)).toBe(1.5);
});

test("a series: from episode to episode, and back to where people came from", async ({ page }) => {
  await page.goto("/en/tv/33050");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Watch S1 E1" }).click();
  await expect(page).toHaveURL(/\/1\/1$/);
  await expect(page.getByRole("button", { name: /^Previous:/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Next: S1 E2: Chapter 2" }).last().click();
  await expect(page).toHaveURL(/\/1\/2$/);
  await expect(player(page).locator("video")).toHaveAttribute("src", /S01E02/);
  await page.getByRole("link", { name: /S1 E4/ }).click();
  await expect(page).toHaveURL(/\/1\/4$/);
  await page.getByRole("button", { name: "Previous: S1 E3: Chapter 3" }).click();
  await expect(page).toHaveURL(/\/1\/3$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/tv\/33050/);
});

test("a finished episode leads to the next one", async ({ page }) => {
  await ready(page, "/en/watch/tv/33050/1/1");
  await play(page);
  await jump(page, 129);
  await expect(page.getByRole("button", { name: /Next episode in/ })).toBeVisible();
  await page.getByRole("button", { name: "Stay here" }).click();
  await page.getByRole("button", { name: "Next episode", exact: true }).click();
  await expect(page).toHaveURL(/\/1\/2$/);
});

test.describe("when the video host is down", () => {
  test.use({ allowErrors: [/Failed to load resource/] });
  test("the player says so, and can try again", async ({ page }) => {
    const down = (url: URL) => url.hostname === "upload.wikimedia.org";
    await page.route(down, (route) => route.fulfill({ status: 503 }));
    await page.goto("/en/watch/movie/45745");
    await expect(page.getByRole("heading", { name: "This film did not load" })).toBeVisible();
    await page.unroute(down);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.poll(() => at(page)).toBeGreaterThan(0.2);
  });
});

test("a title the site may not show leads to its page", async ({ page }) => {
  await page.goto("/en/watch/movie/101");
  await expect(page).toHaveURL(/\/en\/movie\/101/);
});

test("the full films have a licence, and no row or menu link of their own", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { name: "Trending Now" })).toBeAttached();
  await expect(page.getByText("Watch Free")).toHaveCount(0);
  await page.goto("/en/watch/movie/4808");
  await expect(page.getByRole("link", { name: "Public domain (US)" })).toHaveAttribute("href", /creativecommons/);
});

test("recommendations appear once the browser remembers something", async ({ page }) => {
  await page.goto("/en/discover");
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("heading", { name: "Recommended for You" })).toHaveCount(0);
  await page.goto("/en/movie/101");
  await page.waitForLoadState("networkidle");
  await page.goto("/en/discover");
  await expect(page.getByRole("heading", { name: "Recommended for You" })).toBeAttached();
});
