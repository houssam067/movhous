import { expect, FIXTURE, test, expectFilter, resetFilters, setFilter } from "./fixtures";

test("suggestions: debounced, keyboard friendly, remembered", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", (r) => r.url().includes("/api/suggest") && calls.push(new URL(r.url()).searchParams.get("q")!));
  await page.goto("/en/about");
  // The shortcut exists once the page scripts have started.
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("/");
  const input = page.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.pressSequentially("lantern", { delay: 30 });
  await expect(page.getByRole("option")).toHaveCount(8);
  expect(calls).toEqual(["lantern"]);

  await input.press("ArrowDown");
  const active = await input.getAttribute("aria-activedescendant");
  await expect(page.locator(`[id="${active}"]`)).toHaveAttribute("aria-selected", "true");
  await input.press("ArrowUp");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/en\/search\?q=lantern$/);
  await expect(page.getByRole("heading", { name: "Results for “lantern”" })).toBeVisible();

  await page.getByRole("button", { name: "Search", exact: true }).first().click();
  await page.getByRole("combobox", { name: /^Search films/ }).fill("");
  await expect(page.getByRole("heading", { name: "Recent searches" })).toBeVisible();
  await expect(page.getByRole("button", { name: "lantern", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear recent searches" }).click();
  await expect(page.getByRole("heading", { name: "Recent searches" })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("combobox", { name: /^Search films/ })).toBeHidden();
  await expect(page.getByRole("button", { name: "Search", exact: true }).first()).toBeFocused();
});

test("suggestions can be limited to movies, series, actors or directors", async ({ page }) => {
  await page.goto("/en/about");
  await page.getByRole("banner").getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox").fill("a");
  await page.getByRole("combobox").fill("example");
  const types = page.getByRole("group", { name: "Type of result" });
  await types.getByRole("button", { name: "Directors" }).click();
  await expect(page.getByRole("option").first()).toContainText("Bruno Example");
  await types.getByRole("button", { name: "Actors" }).click();
  await expect(page.getByText("No match for “example”.", { exact: false }).last()).toBeVisible();
  await page.getByRole("combobox").fill("lantern");
  await types.getByRole("button", { name: "TV Series" }).click();
  await expect(page.getByRole("option").first()).toContainText("Series");
  await expect(page.getByRole("option").filter({ hasText: "Movie," })).toHaveCount(0);
  await page.getByRole("option").first().click();
  await expect(page).toHaveURL(/\/en\/tv\/\d+/);
  await expect(page.getByRole("combobox")).toBeHidden();
});

test("finds people and opens their page", async ({ page }) => {
  await page.goto("/en/search?q=bruno&type=director");
  await page.getByRole("link", { name: /Bruno Example/ }).click();
  await expect(page).toHaveURL(/\/en\/person\/9002/);
});

test("types, year, pages and empty results", async ({ page }) => {
  await page.goto("/en/search?q=1");
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByRole("navigation", { name: "Type of result" }).getByRole("link", { name: "Movies" }).click();
  await expect(page).toHaveURL(/type=movie/);
  await setFilter(page, "Year", "2013");
  await expect(page).toHaveURL(/year=2013/);
  await expect(page.locator("article.card").first()).toContainText("2013");
  await resetFilters(page);
  await expect(page).toHaveURL(/search\?q=1&type=movie$/);
  await page.goto("/en/search?q=zzzz");
  await expect(page.getByRole("heading", { name: "Nothing found for “zzzz”" })).toBeVisible();
});

test("search filters by genre, rating and language, and sorts", async ({ page }) => {
  await page.goto("/en/search?q=1&type=movie");
  await expect(page.getByText(/closest matches/)).toHaveCount(0);
  await setFilter(page, "Genre", { label: "Horror" });
  await expect(page).toHaveURL(/q=1&type=movie&genre=27$/);
  await expect(page.getByText(/cover the 100 closest matches/)).toBeVisible();
  await setFilter(page, "Minimum rating", "7");
  await expect(page).toHaveURL(/rating=7/);
  await setFilter(page, "Sort by", "rating");
  await expect(page).toHaveURL(/sort=rating/);
  await expectFilter(page, "Sort by", "rating");
  const ratings = (await page.locator("main article.card").allTextContents()).map((text) => Number(/(\d\.\d)/.exec(text)?.[1]));
  expect(ratings.length).toBeGreaterThan(1);
  expect(ratings.every((r) => r >= 7)).toBe(true);
  expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
  await setFilter(page, "Original language", "ja");
  await expect(page.getByRole("heading", { name: "No titles match these filters" })).toBeVisible();
});

test("discovery filters live in the address and survive Back", async ({ page }) => {
  await page.goto("/en/movies");
  await setFilter(page, "Genre", { label: "Horror" });
  await expect(page).toHaveURL(/genre=27/);
  await setFilter(page, "Minimum rating", "8");
  await expect(page).toHaveURL(/genre=27&rating=8/);
  await setFilter(page, "Sort by", "rating");
  await expect(page.getByText("only titles with at least 200 votes")).toBeVisible();
  await page.goBack();
  await expectFilter(page, "Sort by", "popularity");
  await expectFilter(page, "Genre", "27");
  await resetFilters(page);
  await expect(page).toHaveURL(/\/en\/movies$/);
  await expectFilter(page, "Genre", "");
});

test("filters that match nothing explain what to change", async ({ page }) => {
  await page.goto("/en/tv?year=1901");
  await expect(page.getByRole("heading", { name: "No titles match these filters" })).toBeVisible();
});

test("the credential reaches TMDB but never the browser", async ({ page, request }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => {
    if (r.url().startsWith("http://localhost:3100")) bodies.push(JSON.stringify(r.headers()) + (await r.text().catch(() => "")));
  });
  // A year of its own for each run: Next.js keeps the answers of earlier runs, and then nothing is asked.
  await page.goto(`/en/movies?genre=18&year=${1950 + (Date.now() % 70)}`);
  await page.waitForLoadState("networkidle");
  expect(bodies.length).toBeGreaterThan(3);
  expect(bodies.some((b) => b.includes("fixture-token"))).toBe(false);
  const seen = (await (await request.get(`${FIXTURE}/__requests`)).json()) as { auth: string }[];
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.filter((r) => r.auth !== "Bearer fixture-token")).toEqual([]);
});
