import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const PAGES = ["/en", "/en/movies", "/en/movie/101", "/en/tv/101", "/en/tv/104?tab=ratings", "/en/tv/101/season/1", "/en/theater/tv/101/2/2", "/en/theater/tv/102/1/1", "/en/theater/movie/101", "/en/theater/movie/102", "/en/watch/movie/45745", "/en/watch/movie/961", "/en/watch/tv/33050/1/2", "/en/movie/45745", "/en/person/9001", "/en/search?q=lantern", "/en/search?q=example&type=director", "/en/discover", "/en/moods/horror-night", "/en/pick", "/en/anime", "/en/anime?type=movie", "/en/gems", "/en/trending", "/en/new", "/en/my-list", "/en/collection/award-winning", "/en/favorites", "/en/about", "/en/collection/latest-episodes", "/en/profiles", "/en/profiles/new"];

for (const theme of ["dark", "light"]) for (const path of PAGES) {
  test(`${path} has no WCAG A or AA violations and fits the screen${theme === "light" ? ", in light mode" : ""}`, async ({ page, context }) => {
    await context.addCookies([{ name: "rideau_theme", value: theme, url: "http://localhost:3100" }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("iframe").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const theme of ["dark", "light"]) test(`the search window is accessible in ${theme} mode`, async ({ page, context }) => {
  await context.addCookies([{ name: "rideau_theme", value: theme, url: "http://localhost:3100" }]);
  await page.goto("/en/about");
  await page.waitForLoadState("networkidle"); // The shortcut exists once the page scripts have started.
  await page.keyboard.press("/");
  await page.getByRole("combobox").fill("lantern");
  await expect(page.getByRole("option")).toHaveCount(8);
  const { violations } = await new AxeBuilder({ page }).include("header").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

for (const theme of ["dark", "light"]) test(`the details window is accessible in ${theme} mode`, async ({ page, context }) => {
  await context.addCookies([{ name: "rideau_theme", value: theme, url: "http://localhost:3100" }]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  await page.locator("article.card").first().getByRole("link").click();
  await expect(page.locator("dialog.title-window article").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const { violations } = await new AxeBuilder({ page }).include("dialog.title-window").analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
});

test("the first Tab offers to skip the navigation", async ({ page }) => {
  await page.goto("/en/about");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
});
