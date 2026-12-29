import { expect, test } from "./fixtures";

test("My List: add from a card, keep after refresh, filter, remove, undo", async ({ page }) => {
  await page.goto("/en/my-list");
  await expect(page.getByRole("heading", { name: "My List is empty" })).toBeVisible();
  const names: string[] = [];
  for (const path of ["/en/movies", "/en/tv"]) {
    await page.goto(path);
    const card = page.locator("article.card").first();
    names.push((await card.getByRole("heading").textContent())!);
    const add = card.getByRole("button", { name: `Add ${names.at(-1)} to My List` });
    await add.focus();
    await page.keyboard.press("Enter");
    await expect(add).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("/en/watchlist"); // The address used before the page was renamed.
  await expect(page).toHaveURL(/\/en\/my-list$/);
  await page.reload();
  await expect(page.locator("article.card")).toHaveCount(2);
  await page.getByRole("button", { name: "Movies", exact: true }).click();
  await expect(page.locator("article.card")).toHaveCount(1);
  const saved = page.locator("main").getByRole("link", { name: names[0], exact: true });
  await expect(saved).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: `Remove ${names[0]} from My List` }).first().click();
  await expect(page.locator("article.card")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("article.card")).toHaveCount(2);
});

test("favorites are a separate list", async ({ page }) => {
  await page.goto("/en/movie/115");
  const heart = page.getByRole("button", { name: "Favorite", exact: true });
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await page.goto("/en/my-list");
  await expect(page.getByRole("heading", { name: "My List is empty" })).toBeVisible();
  await page.locator("main").getByRole("navigation", { name: "Your library" }).getByRole("link", { name: "Favorites" }).click();
  await expect(page.locator("article.card")).toHaveCount(1);
});

test("recently viewed fills by itself and can be cleared", async ({ page }) => {
  for (const id of [111, 112]) {
    await page.goto(`/en/movie/${id}`);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("rideau:library:v1"))).toContain(String(id));
  }
  await page.goto("/en/history");
  await expect(page.locator("article.card")).toHaveCount(2);
  await expect(page.locator("article.card").first()).toContainText("112");
  await page.getByRole("button", { name: "Clear viewing history" }).click();
  await page.getByRole("button", { name: "Yes, clear" }).click();
  await expect(page.getByRole("heading", { name: "Nothing viewed yet" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Nothing viewed yet" })).toBeVisible();
});

test("two tabs stay in step", async ({ page, context }) => {
  await page.goto("/en/my-list");
  const other = await context.newPage();
  await other.route((url) => url.hostname !== "localhost", (route) => route.abort());
  await other.goto("/en/movie/115");
  await other.getByRole("button", { name: "My List", exact: true }).click();
  await expect(page.locator("article.card")).toHaveCount(1);
});

test("blocked storage is reported, not hidden", async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await page.goto("/en/movie/115");
  await page.getByRole("button", { name: "Favorite", exact: true }).click();
  await expect(page.getByText("Your browser blocked saving.")).toBeVisible();
});
