import { expect, test } from "./fixtures";

test("hero can be driven by hand and stops rotating", async ({ page, isMobile }) => {
  await page.goto("/en");
  const hero = page.getByRole("region", { name: "Trending today" });
  const slide = hero.getByRole("group");
  await expect(slide).toHaveAccessibleName(/^1 of 5/);
  // Phones have the progress marks but no arrows.
  if (isMobile) await hero.getByRole("button", { name: /^Show / }).nth(1).click();
  else await hero.getByRole("button", { name: "Next title" }).click();
  await expect(slide).toHaveAccessibleName(/^2 of 5/);
  await expect(hero.getByRole("button", { name: "Resume rotation" })).toBeVisible();
  if (isMobile) await hero.getByRole("button", { name: /^Show / }).first().click();
  else await hero.getByRole("button", { name: "Previous title" }).click();
  await expect(slide).toHaveAccessibleName(/^1 of 5/);
  await expect(hero.getByRole("link", { name: "Play", exact: true })).toHaveAttribute("href", /\/en\/watch\/(movie|tv)\/101/);
  await expect(hero.getByRole("link", { name: /^More info about / })).toHaveAttribute("href", /\/en\/(movie|tv)\/101/);
  await expect(slide).toContainText("#1 Trending today");
  await expect(slide).toContainText("HD trailer");
});

test("hero: a press on the arrow before the scripts are there is not lost", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no arrows");
  let release = () => {};
  const held = new Promise<void>((done) => { release = done; });
  await page.route("**/_next/static/chunks/**/*.js", async (route) => { await held; await route.fallback(); });
  await page.route("**/_next/static/chunks/*.js", async (route) => { await held; await route.fallback(); });
  await page.goto("/en", { waitUntil: "commit" });
  const hero = page.getByRole("region", { name: "Trending today" });
  const arrow = hero.getByRole("button", { name: "Next title" });
  const place = await arrow.boundingBox();
  await arrow.click();
  await expect(hero.getByRole("group")).toHaveAccessibleName(/^1 of 5/);
  release();
  await expect(hero.getByRole("group")).toHaveAccessibleName(/^2 of 5/);
  await expect(hero.getByRole("button", { name: "Resume rotation" })).toBeVisible();
  // The pause button that comes with the scripts does not push the arrow from under the pointer.
  expect((await arrow.boundingBox())!.x).toBe(place!.x);
});

test("hero rotates by itself and pauses while the keyboard is inside", async ({ page }) => {
  await page.goto("/en");
  const hero = page.getByRole("region", { name: "Trending today" });
  const bar = page.locator(".hero-progress");
  await expect(bar).toHaveCSS("animation-play-state", "running");
  const watch = hero.getByRole("link", { name: "Play", exact: true });
  await watch.focus();
  await expect(bar).toHaveCSS("animation-play-state", "paused");
  await watch.blur();
  await bar.evaluate((el) => el.getAnimations()[0].finish());
  await expect(hero.getByRole("group")).toHaveAccessibleName(/^2 of 5/);
});

test("reduced motion: the hero never moves by itself", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  const hero = page.getByRole("region", { name: "Trending today" });
  await expect(hero.getByRole("group")).toHaveAccessibleName(/^1 of 5/);
  await expect(page.locator(".hero-progress")).toHaveCount(0);
  await expect(hero.getByRole("button", { name: /rotation/ })).toHaveCount(0);
});

test("the hero shows the logo of a title that can be read, and the title itself without one", async ({ page }) => {
  await page.goto("/en");
  const hero = page.getByRole("region", { name: "Trending today" });
  const heading = hero.getByRole("heading", { level: 2 });
  const facts = hero.getByRole("group").locator("p").first();
  // The dark logo has more votes, but nobody could read it.
  const logo = heading.getByRole("img", { name: "Seventh Orchard 101" });
  await expect(logo).toHaveAttribute("src", /logo-light-101/);
  await expect(heading).toHaveAccessibleName("Seventh Orchard 101");
  // The words rise into place first.
  const settled = () => hero.getByRole("group").evaluate((group) => Promise.all(group.getAnimations({ subtree: true }).map((animation) => animation.finished)));
  await settled();
  // Inside the hero, because a press may scroll the page.
  const fromBottom = async () => { const [box, line] = [(await hero.boundingBox())!, (await facts.boundingBox())!]; return box.y + box.height - line.y; };
  expect(Math.abs((await logo.boundingBox())!.x - (await facts.boundingBox())!.x)).toBeLessThan(1);
  const before = await fromBottom();
  // The third title has only a dark logo.
  await hero.getByRole("button", { name: /^Show / }).nth(2).click();
  await expect(hero.getByRole("group")).toHaveAccessibleName(/^3 of 5.*102$/);
  await expect(heading).toContainText("102");
  await expect(heading.getByRole("img")).toHaveCount(0);
  await expect.poll(async () => Math.abs((await fromBottom()) - before)).toBeLessThan(1);
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.goto("/ar");
  await expect(page.locator(".hero-logo")).toHaveAttribute("src", /logo-light-ar-101/);
});

const SECTIONS = ["Top 10 Movies This Week", "Top 10 TV Series This Week", "Trending Now", "Latest Episodes", "New Releases", "Top Rated"];

test("every section is in its place and has a working View all link", async ({ page, request }) => {
  await page.goto("/en");
  const main = page.locator("main");
  await expect(main.locator("section.rail h2")).toHaveText(SECTIONS);
  const hrefs = await Promise.all(SECTIONS.map((name) => main.getByRole("link", { name: `View all: ${name}`, exact: true }).getAttribute("href")));
  const answers = await Promise.all([...new Set(hrefs)].map((href) => request.get(href!)));
  expect(answers.map((a) => a.status())).toEqual(answers.map(() => 200));
});

test("Continue Watching comes after the two Top 10 rows", async ({ page }) => {
  await page.goto("/en/about");
  await page.evaluate(() => localStorage.setItem("rideau:progress:v1", JSON.stringify([{ title: { type: "movie", id: 101, title: "Seventh Orchard 101", poster: null, backdrop: null, rating: 7, year: 2013 }, video: "main101xxxx", videoName: "Official trailer", time: 45, duration: 120 }])));
  await page.goto("/en");
  await expect(page.locator("main section.rail h2").nth(2)).toHaveText("Continue Watching Trailers");
  await expect(page.locator("main section.rail h2").nth(1)).toHaveText("Top 10 TV Series This Week");
  await expect(page.locator("main section.rail h2").nth(0)).toHaveText("Top 10 Movies This Week");
});

test("a title appears in one row only, besides the Top 10", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator("main section.rail h2")).toHaveCount(SECTIONS.length);
  const links = await page.locator("main section.rail:not(:has(ol)) article.card a").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
  expect(links.length).toBeGreaterThan(20);
  const spotlight = page.locator("main section", { hasText: "One of the best-rated films on TMDB" });
  await expect(spotlight.getByRole("link")).toHaveText([/^Watch/, "Trailer"]);
  const film = (await spotlight.getByRole("link", { name: "Trailer" }).getAttribute("href"))!.match(/movie\/\d+/)![0];
  expect(links.filter((href) => href!.includes(`${film}-`))).toEqual([]);
  expect(new Set(links).size).toBe(links.length);
});

test("rows appear once when reached, and stand still with reduced motion", async ({ page }) => {
  await page.goto("/en");
  const row = page.getByRole("region", { name: "Top Rated" });
  const opacity = () => row.locator(".rail-scroll > li").first().evaluate((el) => Number(getComputedStyle(el).opacity));
  await expect(row).toHaveAttribute("data-reveal", "waiting");
  expect(await opacity()).toBe(0);
  await row.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect.poll(opacity).toBe(1);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(row).toHaveAttribute("data-reveal", "shown");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  expect(await opacity()).toBe(1);
});

test("rails scroll with their arrows", async ({ page, isMobile }) => {
  test.skip(isMobile, "touch screens swipe instead");
  await page.goto("/en");
  const back = page.getByRole("button", { name: "Scroll Trending Now back" });
  await expect(back).toBeDisabled();
  await page.getByRole("button", { name: "Scroll Trending Now forward" }).click();
  await expect(back).toBeEnabled();
});

test("the header is clear at the top and turns black while scrolling", async ({ page, isMobile }) => {
  await page.goto("/en");
  const solid = () => page.locator(".site-header").evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--header-solid")));
  expect(await solid()).toBe(0);
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect.poll(solid).toBe(1);
  if (isMobile) {
    // On phones it leaves on the way down and is back with the first movement up.
    await expect(page.getByRole("banner")).not.toBeInViewport();
    await page.evaluate(() => window.scrollTo({ top: 800, behavior: "instant" }));
    expect(await solid()).toBe(1);
  }
  await expect(page.getByRole("banner")).toBeInViewport();
});

test("Top 10 states its period and source, and switches between them", async ({ page }) => {
  await page.goto("/en");
  const row = page.getByRole("region", { name: /^Top 10 Movies/ });
  await expect(row.getByRole("listitem")).toHaveCount(10);
  await expect(row.getByRole("heading", { level: 2 })).toHaveText("Top 10 Movies This Week");
  await expect(row.getByText(/TMDB’s weekly trending list/)).toBeVisible();
  await expect(row.getByRole("listitem").first()).toContainText("Number 1");
  await expect(row.getByRole("listitem").first()).toContainText("101");
  await row.getByRole("button", { name: "Today" }).click();
  await expect(row.getByRole("heading", { level: 2 })).toHaveText("Top 10 Movies Today");
  await expect(row.getByRole("listitem").first()).toContainText("105");
});

test("a cover grows a little under a mouse, moves nothing around it, and a click opens it", async ({ page, isMobile }) => {
  test.skip(isMobile, "there is no mouse");
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  const card = page.locator("article.card").nth(1);
  const name = (await card.getByRole("heading").textContent())!;
  const art = card.locator(".card-art");
  await art.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 400);
  await page.waitForTimeout(400);
  // The neighbours: the cards before and after the one that grows.
  const place = () => page.locator("article.card").evaluateAll((all) => [all[0], all[2], all[3]].map((el) => { const r = (el as HTMLElement).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  const [before, box] = [await place(), (await art.boundingBox())!];
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(async () => (await art.boundingBox())!.width / box.width).toBeCloseTo(1.035, 2);
  expect(await place()).toEqual(before);
  await card.getByRole("link").click();
  await expect(page.getByRole("dialog", { name })).toBeVisible();
});

test("the save button is always on touch screens and appears on hover or focus elsewhere", async ({ page, isMobile }) => {
  await page.goto("/en/movies");
  const card = page.locator("article.card").first();
  const save = card.locator(".card-save");
  await expect(save).toHaveCSS("opacity", isMobile ? "1" : "0");
  if (!isMobile) {
    await card.getByRole("button", { name: /My List/ }).focus();
    await expect(save).toHaveCSS("opacity", "1");
  }
});

test("Continue Watching: a trailer left halfway comes back and resumes", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("region", { name: "Continue Watching Trailers" })).toHaveCount(0);
  await page.goto("/en/theater/movie/111");
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  await page.evaluate(() => { (window as never as { __player: { time: number } }).__player.time = 45; });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("rideau:progress:v1")), { timeout: 6000 }).toContain('"time":45');
  await page.goto("/en");
  const row = page.getByRole("region", { name: "Continue Watching Trailers" });
  await expect(row.getByText("1:15 left")).toBeVisible();
  await row.getByRole("link").click();
  await expect(page.getByText("Picked up at 0:45")).toBeVisible();
  const time = () => page.evaluate(() => (window as never as { __player: { time: number } }).__player.time);
  expect(await time()).toBe(45);
  await page.getByRole("button", { name: "Start over" }).click();
  expect(await time()).toBe(0);
  await page.goto("/en");
  await row.getByRole("button", { name: /^Remove .* from Continue Watching$/ }).click();
  await expect(row).toHaveCount(0);
});

test("a missing poster becomes a labelled curtain", async ({ page }) => {
  await page.goto("/en/movie/103");
  await expect(page.getByTestId("poster-fallback").first()).toContainText("Quiet Engine 103");
});

test("styles added by a browser extension do not break links or labels", async ({ page }) => {
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent = "a { color: #000 } .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden }";
    document.head.append(style);
  }));
  await page.goto("/en");
  await page.waitForFunction(() => [...document.styleSheets].some((s) => !s.href && [...s.cssRules].some((r) => r.cssText.startsWith("a {"))));
  const colors = await page.locator("a:visible").evaluateAll((links) => links.map((a) => getComputedStyle(a).color));
  expect(colors.length).toBeGreaterThan(5);
  expect(colors).not.toContain("rgb(0, 0, 0)");
});
