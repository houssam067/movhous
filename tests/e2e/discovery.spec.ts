import { expect, test, resetFilters, setFilter } from "./fixtures";

test("pick something: explains itself and never repeats", async ({ page }) => {
  await page.goto("/en/pick");
  await page.getByLabel("Mood").selectOption("mind-bending");
  await page.getByLabel("Time available").selectOption("120");
  await page.getByRole("button", { name: "Pick a title" }).click();
  const title = page.locator("main article h2");
  await expect(title).toBeVisible();
  await expect(page.getByText(/It fits “Mind-Bending”/)).toBeVisible();
  await expect(page.getByText(/within your limit of 2h/)).toBeVisible();
  const seen = new Set([await title.textContent()]);
  for (let i = 0; i < 3; i++) {
    const before = (await title.textContent())!;
    await page.getByRole("button", { name: "Try another" }).click();
    await expect(title).not.toHaveText(before);
    seen.add(await title.textContent());
  }
  expect(seen.size).toBe(4);
  await page.reload();
  await expect(page.locator("main").getByLabel("Mood")).toHaveValue("mind-bending");
});

test("pick something: no match", async ({ page }) => {
  await page.goto("/en/pick");
  await page.getByLabel("Time available").selectOption("30");
  await page.getByRole("button", { name: "Pick a title" }).click();
  await expect(page.getByRole("heading", { name: "No title matches all of that" })).toBeVisible();
});

test.describe(() => {
  test.use({ allowErrors: [/502/] });
  test("pick something: a failed request can be retried", async ({ page }) => {
    await page.route("**/api/pick**", (route) => route.fulfill({ status: 502, json: { error: "unavailable" } }), { times: 1 });
    await page.goto("/en/pick");
    await page.getByRole("button", { name: "Pick a title" }).click();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("main article h2")).toBeVisible();
  });
});

test("hidden gems states its criteria and filters by genre", async ({ page }) => {
  await page.goto("/en/gems");
  await expect(page.locator("main").getByText(/Rated 7.5 or higher, by 300 to 4,000 voters/)).toBeVisible();
  await page.getByRole("link", { name: "Drama", exact: true }).click();
  await expect(page).toHaveURL(/genre=18/);
  await expect(page.locator("article.card").first()).toBeVisible();
});

test("hidden gems: visitors can move the limits and go back to the defaults", async ({ page }) => {
  await page.goto("/en/gems?genre=18");
  await page.getByLabel("Minimum rating").selectOption("8.5");
  await expect(page).toHaveURL(/genre=18&rating=8.5$/);
  await expect(page.locator("main").getByText(/Rated 8.5 or higher/)).toBeVisible();
  await page.getByLabel("Maximum popularity").selectOption("40");
  await expect(page).toHaveURL(/popularity=40/);
  await expect(page.locator("main").getByText(/popularity score of 40 or less/)).toBeVisible();
  await page.getByRole("link", { name: "Reset filters" }).click();
  await expect(page).toHaveURL(/gems\?genre=18$/);
  await page.goto("/en/gems?rating=1&minVotes=-5");
  await expect(page.locator("main").getByText(/Rated 7.5 or higher, by 300 to 4,000 voters/)).toBeVisible();
});

test("moods have the names from the brief, and earlier addresses still work", async ({ page }) => {
  await page.goto("/en/discover");
  for (const name of ["Mind-Bending", "Feel-Good", "Edge of Your Seat", "Dark & Mysterious", "Epic Adventure", "Romantic", "Emotional", "Futuristic", "Comedy Night", "Horror Night", "Family Night"]) {
    await expect(page.locator("main").getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  // Every mood has its own photo. One of them finds no film of its own among the invented ones.
  const photos = await page.locator("main a[href*='/moods/'] img").evaluateAll((all) => all.map((img) => img.getAttribute("src")));
  expect(photos.length).toBeGreaterThanOrEqual(10);
  expect(new Set(photos).size).toBe(photos.length);
  for (const name of ["Popular Movies", "Popular TV Series", "Coming Soon", "Action Movies", "Science Fiction", "Horror", "Comedy", "Drama", "Animation", "Hidden Gems"]) {
    await expect(page.getByRole("link", { name: `View all: ${name}`, exact: true })).toBeAttached();
  }
  await page.goto("/en/moods/scary-night");
  await expect(page).toHaveURL(/moods\/horror-night$/);
});

test("French is gone: old addresses, saved choices and French browsers lead to English", async ({ page, request, context }) => {
  await page.goto("/fr/movies?genre=18");
  await expect(page).toHaveURL(/\/en\/movies\?genre=18$/);
  await expect(page.getByRole("link", { name: /français/i })).toHaveCount(0);
  await context.addCookies([{ name: "rideau_lang", value: "fr", url: "http://localhost:3100" }]);
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  const french = await request.get("/", { headers: { "accept-language": "fr-FR,fr;q=0.9" } });
  expect(new URL(french.url()).pathname).toBe("/en");
  expect(new URL((await request.get("/fr")).url()).pathname).toBe("/en");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/fr/");
  // French stays as the language of a film.
  await page.goto("/en/movies?language=fr");
  await expect(page.locator("article.card").first()).toBeVisible();
});

test("New & Popular lists its sections with their basis", async ({ page }) => {
  await page.goto("/en/new");
  await expect(page.getByRole("heading", { level: 1, name: "New & Popular" })).toBeVisible();
  for (const name of ["Trending This Week", "Top 10 Movies This Week", "Top 10 TV Series This Week", "Latest Episodes", "New Releases", "Upcoming Movies", "Popular Movies", "Popular TV Series", "Top Rated", "Most Anticipated"]) {
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
  }
  await expect(page.getByText("Number 1 on TMDB’s trending list this week")).toBeVisible();
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Most Anticipated" }).click();
  await expect(page.getByText(/Films opening more than six weeks from now/)).toBeInViewport();
});

test("award winners name their source", async ({ page }) => {
  await page.goto("/en/collection/award-winning");
  await expect(page.getByText(/Academy Award for Best Picture.*Travis Bell/)).toBeVisible();
  await expect(page.locator("article.card")).toHaveCount(20);
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
});

test("navigation marks the current page and reaches the personal pages", async ({ page, isMobile }) => {
  // New & Popular has an address but no entry, so nothing is marked there.
  await page.goto("/en/new");
  const menu = page.getByRole("navigation", { name: isMobile ? "Quick navigation" : "Main" });
  await expect(menu.getByRole("link", { name: "Home" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^New( & Popular)?$/ })).toHaveCount(0);
  await expect(menu.locator("[aria-current]")).toHaveCount(0);
  await page.goto("/en/anime");
  if (isMobile) {
    const bar = page.getByRole("navigation", { name: "Quick navigation" });
    await expect(bar.getByRole("link", { name: "Anime", exact: true })).toHaveAttribute("aria-current", "page");
    await bar.getByRole("link", { name: "My List" }).click();
    await expect(page).toHaveURL(/my-list/);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Favorites" }).click();
  } else {
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Anime" })).toHaveAttribute("aria-current", "page");
    const trigger = page.getByRole("button", { name: "Your space" });
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
    await trigger.click();
    await page.getByRole("navigation", { name: "Your space" }).getByRole("link", { name: "Favorites" }).click();
  }
  await expect(page).toHaveURL(/favorites/);
  await expect(page.getByRole("heading", { level: 1, name: "Favorites" })).toBeVisible();
});

test("anime: its own place in the menu, both Top 10 rows, and a list with filters for series and films", async ({ page, isMobile }) => {
  await page.goto("/en/tv");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  if (isMobile) {
    // The bar at the bottom has Anime, so the menu does not repeat it.
    const sheet = page.getByRole("dialog").getByRole("navigation", { name: "Menu" });
    await expect(sheet.getByRole("link", { name: "TV Series" })).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Anime" })).toHaveCount(0);
    await page.keyboard.press("Escape");
  }
  const menu = page.getByRole("navigation", { name: isMobile ? "Quick navigation" : "Main" });
  const names = (await menu.getByRole("link").allTextContents()).map((name) => name.trim());
  expect(names.indexOf("Anime")).toBe(names.indexOf(isMobile ? "Home" : "TV Series") + 1);
  await menu.getByRole("link", { name: "Anime" }).click();
  await expect(page).toHaveURL(/\/en\/anime$/);
  await expect(page.getByRole("heading", { level: 1, name: "Anime" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Anime" })).toHaveAttribute("aria-current", "page");

  const ranked = page.locator("main section.rail");
  await expect(ranked.getByRole("heading", { level: 2 })).toHaveText(["Top 10 Anime Series", "Top 10 Anime Films"]);
  for (const i of [0, 1]) await expect(ranked.nth(i).getByRole("listitem")).toHaveCount(10);
  await expect(ranked.first().getByText(/ranked by popularity on TMDB/)).toBeVisible();

  const types = page.getByRole("navigation", { name: "Movies or series" });
  const cards = page.locator(".card-grid article.card a");
  await expect(cards.first()).toHaveAttribute("href", /\/en\/tv\//);
  await types.getByRole("link", { name: "Movies" }).click();
  await expect(page).toHaveURL(/\/en\/anime\?type=movie$/);
  await expect(cards.first()).toHaveAttribute("href", /\/en\/movie\//);

  // A filter and the next page keep the type, and leave the Top 10 out.
  await setFilter(page, "Sort by", "rating");
  await expect(page).toHaveURL(/type=movie&sort=rating/);
  await expect(ranked).toHaveCount(0);
  await page.getByRole("link", { name: "Next" }).click();
  await expect(page).toHaveURL(/type=movie&sort=rating&page=2/);
  await expect(types.getByRole("link", { name: "Movies" })).toHaveAttribute("aria-current", "page");
  await setFilter(page, "Genre", { label: "Thriller" });
  await expect(page).toHaveURL(/type=movie&genre=53&sort=rating$/);
  await expect(cards.first()).toBeVisible();
  await resetFilters(page);
  await expect(page).toHaveURL(/\/en\/anime\?type=movie$/);
});
