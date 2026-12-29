import { expect, test } from "./fixtures";

const service = /^Watch on |^See where to watch/;

test("watch: one press leads to a legal service, and the country is remembered", async ({ page }) => {
  await page.goto("/en/movie/101");
  const main = page.locator("main");
  await expect(page.getByRole("heading", { name: "Where to watch" })).toHaveCount(0);
  // The subscription comes before the shop, and of the two subscriptions only one can be opened directly.
  const watch = main.getByRole("link", { name: service });
  await expect(watch).toHaveText(/^Watch on Fixture Plus/);
  await expect(watch).toHaveAttribute("href", "https://tv.apple.com/us/search?term=Seventh%20Orchard%20101");
  await expect(watch).toHaveAttribute("target", "_blank");
  await expect(main.getByText(/JustWatch/)).toBeVisible();
  // There is no window any more.
  await expect(main.getByRole("button", { name: "Watch", exact: true })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const country = main.getByRole("combobox", { name: "Country" });
  await expect(country).toHaveValue("US");
  await country.selectOption("FR");
  await expect(watch).toHaveText(/^Watch on Sample Store/);
  await expect(watch).toHaveAttribute("href", "https://play.google.com/store/search?q=Seventh%20Orchard%20101&c=movies&gl=fr");
  await page.goto("/en/tv/101");
  await expect(main.getByRole("combobox", { name: "Country" })).toHaveValue("FR");
  await expect(watch).toHaveAttribute("href", /gl=fr$/);
});

test.describe("a visitor from a country without offers", () => {
  test.use({ locale: "de-DE" });
  test("is told so, and gets no Watch button", async ({ page }) => {
    await page.goto("/en/movie/101");
    const main = page.locator("main");
    await expect(main.getByRole("combobox", { name: "Country" })).toHaveValue("DE");
    await expect(main.getByText("No service listed in")).toBeVisible();
    await expect(main.getByRole("link", { name: service })).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Trailer", exact: true })).toBeVisible();
  });
});

test("details window: one Watch and one Trailer button, and it still closes to the page underneath", async ({ page }) => {
  await page.goto("/en/movies");
  await page.waitForLoadState("networkidle");
  await page.locator("article.card").first().getByRole("link").click();
  const details = page.getByRole("dialog");
  await expect(details.getByRole("link", { name: /^Watch / })).toHaveCount(1);
  await expect(details.getByRole("link", { name: "Trailer", exact: true })).toBeVisible();
  await expect(details.getByRole("heading", { name: "Where to watch" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);
  await expect(page).toHaveURL(/\/en\/movies$/);
});

test("watch: only on titles that a service has", async ({ page }) => {
  await page.goto("/en/movie/102");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: service })).toHaveCount(0);
  await expect(page.getByText(/JustWatch/)).toHaveCount(0);
});
