import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const LABEL = /^S2 E[1-6] · \w{3} \d{1,2}$/;

test("latest episodes: each series names its newest episode, the newest first", async ({ page }) => {
  await page.goto("/en/collection/latest-episodes");
  await expect(page.getByRole("heading", { level: 1, name: "Latest Episodes" })).toBeVisible();
  await expect(page.getByText(/an episode in the last seven days, newest first/)).toBeVisible();
  const cards = page.locator("article.card");
  await expect(cards.first()).toBeVisible();
  const labels = await cards.getByText(LABEL).allTextContents();
  expect(labels.length).toBe(await cards.count());
  // One of the invented series always has an episode today.
  const today = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date());
  expect(labels[0].split(" · ")[1]).toBe(today);
  // A card leads to its episode.
  expect(await cards.getByRole("link").evaluateAll((links) => links.every((a) => /^\/en\/theater\/tv\/\d+[^/]*\/2\/[1-6]$/.test(a.getAttribute("href")!)))).toBe(true);
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
});

test("latest episodes: the homepage row shows the episode and leads to the whole list", async ({ page }) => {
  await page.goto("/ar");
  const row = page.locator("section.rail", { has: page.getByRole("heading", { level: 2, name: "أحدث الحلقات" }) });
  await row.scrollIntoViewIfNeeded();
  await expect(row.getByText(/^م\u2068?2\u2069? ح\u2068?[1-6]\u2069? · \d/).first()).toBeVisible();
  await expect(row.getByRole("link", { name: "أحدث الحلقات" })).toHaveAttribute("href", "/ar/collection/latest-episodes");
});

const chooseSeason = async (page: Page, isMobile: boolean, season: string) => {
  if (isMobile) {
    await page.getByRole("button", { name: /^Season: / }).filter({ visible: true }).click();
    await page.getByRole("dialog", { name: "Season" }).getByRole("button", { name: season }).click();
  } else await page.locator("main select:has(option:text('Season 2'))").first().selectOption({ label: `${season} (6 episodes)` });
};
const player = (page: Page) => page.evaluate(() => (window as never as { __player: { calls: string[]; video: string; options: { playerVars: { autoplay: number } } } }).__player);

test("every episode of every season is a row that leads to the theater", async ({ page, isMobile }) => {
  await page.goto("/en/tv/101");
  await page.waitForLoadState("networkidle");
  const panel = page.getByRole("tabpanel", { name: "Episodes" });
  const rows = panel.locator("li[data-episode]");
  for (const season of [1, 2]) {
    if (season === 2) {
      await chooseSeason(page, isMobile, "Season 2");
      await expect(rows.first().getByRole("link")).toHaveAttribute("href", /\/2\/1$/);
    }
    await expect(rows).toHaveCount(6);
    expect(await rows.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `/en/theater/tv/101-seventh-orchard-101/${season}/${n}`));
    await expect(rows.getByRole("button")).toHaveCount(0);
    expect(await rows.getByRole("link").evaluateAll((links) => Math.min(...links.map((a) => a.getBoundingClientRect().height)))).toBeGreaterThanOrEqual(44);
  }
  await expect(rows.last()).toContainText("No description available");
  await rows.nth(1).getByRole("link").click();
  await expect(page).toHaveURL(/\/en\/theater\/tv\/101-seventh-orchard-101\/2\/2$/);
  await expect(page.getByRole("heading", { level: 1, name: "Episode 2: Chapter 2" })).toBeVisible();
  await page.getByRole("link", { name: "Leave the theater" }).click();
  await expect(page).toHaveURL(/\/en\/tv\/101(-seventh-orchard-101)?$/);
});

test("the theater shows the best official video of an episode and says what it is", async ({ page }) => {
  const now = page.locator("main p[aria-live=polite]");
  for (const [path, label, video] of [["2/2", "Clip from this episode", "episodeclip2"], ["2/3", "Season 2 trailer", "season2trailer"], ["1/3", "Series trailer", "main101xxxx"]]) {
    await page.goto(`/en/theater/tv/101/${path}`);
    await expect(now).toContainText(label);
    await expect.poll(async () => (await player(page))?.video).toBe(video);
    const { calls, options } = await player(page);
    expect(options.playerVars.autoplay).toBe(0);
    expect(calls).not.toContain("play");
  }
  await page.goto("/en/theater/tv/102/1/2");
  await expect(page.getByText("No trailer available")).toBeVisible();
  await expect(page.locator("main iframe")).toHaveCount(0);
});

test("in the theater the episode changes in place", async ({ page, isMobile }) => {
  await page.goto("/en/theater/tv/101/1/1");
  await expect(page.locator(".stage-open")).toBeVisible();
  const heading = page.getByRole("heading", { level: 1 });
  const rows = page.locator("li[data-episode]");
  await page.evaluate(() => { (window as never as { kept: boolean }).kept = true; document.querySelector("main iframe")!.setAttribute("data-kept", ""); });
  await rows.nth(3).scrollIntoViewIfNeeded();
  const scroll = () => page.evaluate(() => [Math.round(window.scrollY), Math.round(document.querySelector("main [role=group]")!.scrollTop)]);
  const before = await scroll();
  await rows.nth(3).getByRole("link").click();
  await expect(heading).toHaveText("Episode 4: Chapter 4");
  await expect(page).toHaveURL(/\/1\/4$/);
  await expect(rows.nth(3).getByRole("link")).toHaveAttribute("aria-current", "page");
  await expect(rows.nth(3).getByRole("link")).toBeFocused();
  expect(await scroll()).toEqual(before);
  // The same series trailer goes on as it was.
  expect((await player(page)).calls.filter((c) => c.startsWith("cue"))).toEqual([]);

  // Another season, and the player gets its trailer.
  await chooseSeason(page, isMobile, "Season 2");
  await expect(rows.first().getByRole("link")).toHaveAttribute("href", /\/2\/1$/);
  await expect(heading).toHaveText("Episode 4: Chapter 4");
  await rows.nth(2).getByRole("link").click();
  await expect(heading).toHaveText("Episode 3: Chapter 3");
  await expect.poll(async () => (await player(page)).video).toBe("season2trailer");
  // The page was never loaded again, and neither was the player.
  expect(await page.evaluate(() => (window as never as { kept?: boolean }).kept)).toBe(true);
  await expect(page.locator("main iframe[data-kept]")).toHaveCount(1);
  await page.reload();
  await expect(heading).toHaveText("Episode 3: Chapter 3");
  await expect(rows.nth(2).getByRole("link")).toHaveAttribute("aria-current", "page");
});

test("previous and next go across the seasons, and nothing leads to the watch page", async ({ page }) => {
  await page.goto("/en/theater/tv/101/1/6");
  const main = page.locator("main");
  await expect(main.getByText("No description yet.")).toBeVisible();
  await expect(main.getByRole("link", { name: /^Watch on Fixture Plus/ })).toBeVisible();
  await expect(main.locator("a[href^='/en/watch/']")).toHaveCount(0);
  await main.getByRole("link", { name: /^Next episode/ }).click();
  await expect(page).toHaveURL(/\/2\/1$/);
  await expect(page.locator("li[data-episode] a[aria-current=page]")).toHaveAttribute("href", /\/2\/1$/);
  await main.getByRole("link", { name: /^Previous: / }).click();
  await expect(page).toHaveURL(/\/1\/6$/);
  await page.goto("/en/theater/tv/101/1/1");
  await expect(main.getByRole("link", { name: /^Next episode/ })).toBeVisible();
  await expect(main.getByRole("link", { name: /^Previous: / })).toHaveCount(0);
});

test("the theater has the two switches of the watch page, and keeps the choice", async ({ page }) => {
  await page.goto("/en/theater/tv/101/2/3");
  await expect(page.locator(".stage-open")).toBeVisible();
  const [spoiler, auto] = [page.getByRole("switch", { name: "Spoiler mode" }), page.getByRole("switch", { name: "Autoplay next" })];
  await expect(spoiler).toBeChecked();
  await expect(auto).toBeChecked();
  const blurred = page.locator("li[data-episode] a > span:last-child > .blur-sm");
  await expect(blurred).toHaveCount(3);
  // The one that is reached is shown.
  await page.locator("li[data-episode] a").nth(3).click();
  await expect(blurred).toHaveCount(2);
  await spoiler.click();
  await expect(blurred).toHaveCount(0);
  await auto.click();
  await page.reload();
  await expect(spoiler).not.toBeChecked();
  await expect(auto).not.toBeChecked();
  await expect(blurred).toHaveCount(0);
});

test("autoplay next goes on after a video, and never plays a shared trailer twice", async ({ page }) => {
  await page.goto("/en/theater/tv/101/2/1");
  await expect(page.locator(".stage-open")).toBeVisible();
  const heading = page.getByRole("heading", { level: 1 });
  const end = () => page.evaluate(() => (window as never as { __player: { options: { events: { onStateChange: (e: { data: number }) => void } } } }).__player.options.events.onStateChange({ data: 0 }));
  const plays = async () => (await player(page)).calls.filter((c) => c === "play").length;
  await end();
  await expect(heading).toHaveText("Episode 2: Chapter 2");
  await expect.poll(async () => (await player(page)).video).toBe("episodeclip2");
  await expect.poll(plays).toBe(1);
  // Episode 3 has the trailer of the season again: it is shown, and waits.
  await end();
  await expect(heading).toHaveText("Episode 3: Chapter 3");
  await expect.poll(async () => (await player(page)).video).toBe("season2trailer");
  expect(await plays()).toBe(1);
  await page.getByRole("switch", { name: "Autoplay next" }).click();
  await end();
  await page.waitForTimeout(600);
  await expect(heading).toHaveText("Episode 3: Chapter 3");
});

test("an episode that does not exist is a page not found, and the old address leads to the series", async ({ page }) => {
  for (const path of ["tv/101/1/99", "tv/101/9/1", "tv/101/1/x", "tv/101/1", "movie/101/1/1"]) {
    await page.goto(`/en/theater/${path}`);
    await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
  }
  await page.goto("/en/tv/101/season/2/episode/2");
  await expect(page).toHaveURL(/\/en\/tv\/101$/);
});

test("an episode of our own plays in our player", async ({ page }) => {
  await page.goto("/en/tv/33050/season/1");
  await page.getByRole("link", { name: /^Episode 2/ }).click();
  await expect(page).toHaveURL(/\/en\/watch\/tv\/33050[^/]*\/1\/2$/);
  await page.goto("/en/theater/tv/33050/1/2");
  await expect(page).toHaveURL(/\/en\/watch\/tv\/33050[^/]*\/1\/2$/);
});
