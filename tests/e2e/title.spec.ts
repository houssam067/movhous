import { expect, test } from "./fixtures";

const player = (page: import("@playwright/test").Page) => page.evaluate(() => (window as never as { __player: { calls: string[]; video: string; options: { host: string; playerVars: { autoplay: number } } } }).__player);

test("movie page shows its details", async ({ page }) => {
  await page.goto("/en/movie/101");
  const main = page.locator("main");
  await expect(main.getByRole("heading", { level: 1, name: "Seventh Orchard 101" })).toBeVisible();
  await expect(main.getByRole("heading", { level: 1 }).getByRole("img")).toHaveAttribute("src", /logo-light-101/);
  for (const text of ["Synopsis", "907 votes", "March 15, 2013", "1h 40m", "English", "Fixture Pictures, Example Studio", "Recommended", "Similar titles"]) {
    await expect(main.getByText(text).first()).toBeVisible();
  }
  await expect(main.getByRole("link", { name: "Bruno Example" }).first()).toHaveAttribute("href", "/en/person/9002-bruno-example");
  await expect(page).toHaveTitle("Seventh Orchard 101 (2013) | MOVhous");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://image.tmdb.org/t/p/w1280/b101.jpg");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://rideau.example/en/movie/101-seventh-orchard-101");
});

test("series page leads to seasons and episodes", async ({ page }) => {
  await page.goto("/en/tv/101");
  await expect(page.locator("main").getByText("Returning series")).toBeVisible();
  await page.getByRole("link", { name: /Season 2/ }).click();
  await expect(page).toHaveURL(/\/en\/theater\/tv\/101[^/]*\/2\/1$/);
  await page.goto("/en/tv/101/season/2");
  await expect(page.getByRole("heading", { level: 1, name: "Season 2" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Episode 6: Chapter 6" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Episode 6: Chapter 6" })).toHaveAttribute("href", "/en/theater/tv/101-seventh-orchard-101/2/6");
  await page.getByRole("link", { name: "Back to Seventh Orchard 101" }).click();
  await expect(page).toHaveURL(/\/en\/tv\/101-seventh-orchard-101$/);
});

test("the ratings map shows every episode and leads to the one that is pressed", async ({ page }) => {
  await page.goto("/en/tv/101");
  await page.getByRole("tab", { name: "Ratings" }).click();
  await expect(page).toHaveURL(/tab=ratings/);
  const map = page.getByRole("grid", { name: "Episode ratings" });
  await expect(map.getByRole("link")).toHaveCount(12);
  await expect(page.getByText("Best episode: Chapter 6 (S2 E6), 9.2. Best season: season 2, 8.8 on average.")).toBeVisible();
  await expect(map.getByRole("link", { name: "Season 2, episode 1, Chapter 1, No rating yet" })).toHaveText("–");

  // One stop for the Tab key, then the arrows.
  await map.getByRole("link", { name: /^Season 1, episode 1,/ }).focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
  await expect(map.getByRole("link", { name: "Season 2, episode 6, Chapter 6, 9.2 out of 10" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/theater\/tv\/101-seventh-orchard-101\/2\/6$/);
  await expect(page.getByRole("heading", { level: 1, name: "Episode 6: Chapter 6" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("the tabs of a series work with keys, Back and a shared address, and hold still", async ({ page, request }) => {
  await page.goto("/en/tv/101");
  await page.waitForLoadState("networkidle");
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  await tab("Cast").scrollIntoViewIfNeeded();
  const top = () => tab("Episodes").evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const before = await top();
  for (const [name, inside] of [["Cast", "Bruno Example"], ["Videos", "Official trailer"], ["Ratings", "Best episode"]]) {
    await tab(name).click();
    await expect(page.getByRole("tabpanel", { name, exact: true })).toContainText(inside);
    await expect(page.getByRole("tabpanel")).toHaveCount(1);
    expect(await top()).toBe(before);
  }
  await page.goBack();
  await expect(tab("Videos")).toHaveAttribute("aria-selected", "true");
  await tab("Videos").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(tab("Cast")).toBeFocused();
  await expect(page).toHaveURL(/tab=cast/);
  await page.keyboard.press("Home");
  await expect(tab("Episodes")).toBeFocused();
  await expect(page).not.toHaveURL(/tab=/);
  await page.goto("/en/tv/101?tab=videos");
  await expect(tab("Videos")).toHaveAttribute("aria-selected", "true");
  // The closed parts are in the document too.
  const html = await (await request.get("/en/tv/101")).text();
  for (const text of ["Chapter 1", "Bruno Example", "Official trailer"]) expect(html).toContain(text);
});

test("episodes that are not out yet are in the list, and the season page gives their dates", async ({ page, isMobile }) => {
  await page.goto("/en/tv/104");
  await page.waitForLoadState("networkidle");
  if (isMobile) {
    await page.getByRole("button", { name: /^Season: / }).filter({ visible: true }).click();
    await page.getByRole("dialog", { name: "Season" }).getByRole("button", { name: "Season 2" }).click();
  } else await page.locator("main select:has(option:text('Season 2'))").selectOption("2");
  const rows = page.locator("li[data-episode]");
  await expect(rows.nth(4)).toContainText("Chapter 5");
  // TMDB has no name for this one, so it has none here.
  await expect(rows.nth(5)).toContainText(/Episode 6\s*No description available/);
  await rows.nth(4).getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Episode 5: Chapter 5" })).toBeVisible();
  await expect(page.getByText("Not aired yet")).toBeVisible();
  await expect(page.getByText("March 4, 2099")).toBeVisible();
  // Nothing offers to watch what does not exist yet.
  await expect(page.locator("main").getByRole("link", { name: /^Watch / })).toHaveCount(0);
  await page.goto("/en/tv/104/season/2");
  const coming = page.locator("div", { has: page.locator("> h2", { hasText: "Coming up" }) }).last();
  await expect(coming.getByRole("listitem")).toHaveText([/^Episode 5: Chapter 5\s*March 4, 2099/, /^Episode 6\s*No date yet/]);
  await expect(coming.getByRole("img")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "Coming up" })).toBeVisible();
});

test("details open in a window over the page, and closing returns to it", async ({ page }) => {
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  const link = page.locator("article.card").nth(2).getByRole("link");
  const name = (await link.textContent())!.trim();
  await link.click();
  const details = page.getByRole("dialog", { name });
  await expect(details).toBeVisible();
  await expect(page).toHaveURL(/\/en\/movie\/\d+/);
  await expect(page).toHaveTitle(new RegExp(`^${name} \\(`));
  for (const text of ["Director", "Genres", "Trailers and clips", "Similar titles"]) await expect(details.getByText(text, { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Movies", includeHidden: true })).toBeAttached();

  // Another title replaces the first, so one step still closes the window.
  await details.locator("article.card").first().getByRole("link").click();
  await expect(details).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/en\/movies$/);

  await link.click();
  await expect(details).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/en\/movies$/);
  await link.click();
  await details.getByRole("link", { name: "Open the full page" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("theater opens the official trailer, does not autoplay, and switches videos", async ({ page }) => {
  await page.goto("/en/theater/movie/101");
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  let state = await player(page);
  expect(state.video).toBe("main101xxxx");
  expect(state.options.host).toBe("https://www.youtube-nocookie.com");
  expect(state.options.playerVars.autoplay).toBe(0);
  expect(state.calls).toEqual([]);

  await page.getByRole("button", { name: /First look/ }).click();
  await expect(page).toHaveURL(/\?v=tease101xxx$/);
  await expect(page.locator("[data-status]")).toBeInViewport({ ratio: 0.9 });
  state = await player(page);
  expect(state.calls).toEqual(["cue:tease101xxx"]);
  await expect(page.locator("iframe")).toHaveAttribute("title", "Video player: First look");
  await page.reload();
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  expect((await player(page)).video).toBe("tease101xxx");
});

test("theater keyboard shortcuts", async ({ page }) => {
  await page.goto("/en/theater/movie/101");
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  for (const key of ["k", "k", "m", "ArrowRight", "ArrowLeft", "n"]) await page.keyboard.press(key);
  expect((await player(page)).calls).toEqual(["play", "pause", "mute", "seek:10", "seek:0", "cue:fan101xxxxx"]);
});

test("a blocked video offers the next one and YouTube", async ({ page }) => {
  await page.goto("/en/theater/movie/101");
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  await page.evaluate(() => (window as never as { __player: { fail: (code: number) => void } }).__player.fail(150));
  const alert = page.getByRole("alert").filter({ hasText: "can’t be played" });
  await expect(alert.getByRole("link", { name: "Open on YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=main101xxxx");
  await alert.getByRole("button", { name: "Play the next video" }).click();
  await expect(alert).toBeHidden();
  expect((await player(page)).video).toBe("fan101xxxxx");
});

test("a title without videos gets a clear message instead of a player", async ({ page }) => {
  await page.goto("/en/theater/movie/102");
  await expect(page.getByRole("heading", { name: "No trailer to show yet" })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
});

test.describe("when YouTube cannot be reached", () => {
  test.use({ allowErrors: [/iframe_api/] });
  test("the theater explains it and can retry", async ({ page }) => {
    await page.route("https://www.youtube.com/iframe_api", (route) => route.abort(), { times: 1 });
    await page.goto("/en/theater/movie/101");
    await expect(page.getByText("The YouTube player did not load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator('[data-status="ready"]')).toBeVisible();
  });
});

test("person page lists acting and directing", async ({ page }) => {
  await page.goto("/en/person/9001");
  await expect(page.getByRole("heading", { level: 1, name: "Ada Fixture" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Acting (25)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Directing (4)" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Best known titles" }).locator("article.card").first()).toBeVisible();
});

test("unknown titles and addresses say so", async ({ page, request }) => {
  await page.goto("/en/movie/99999");
  await expect(page.getByRole("heading", { name: "Nothing is showing at this address" })).toBeVisible();
  expect((await request.get("/en/no-such-page")).status()).toBe(404);
});
test.describe(() => {
  test.use({ allowErrors: [/404/] });
  test("an unknown address keeps the site navigation", async ({ page }) => {
    await page.goto("/en/no-such-page");
    await expect(page.getByRole("heading", { name: "Nothing is showing at this address" })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
  });
});
