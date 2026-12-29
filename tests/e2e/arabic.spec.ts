import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

const PAGES = ["", "/movies", "/movie/101", "/tv/101", "/tv/104?tab=ratings", "/theater/tv/101/2/2", "/search?q=orchard", "/calendar", "/for-you", "/privacy", "/discover", "/person/9002", "/profiles/new"];

for (const theme of ["dark", "light"]) for (const path of PAGES) {
  test(`/ar${path} is accessible, right to left, and fits${theme === "light" ? ", in light mode" : ""}`, async ({ page, context, isMobile }) => {
    await context.addCookies([{ name: "rideau_theme", value: theme, url: "http://localhost:3100" }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/ar${path}`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("iframe").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    for (const width of isMobile ? [360, 390] : [768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      // Cards that spread out need a moment to find their new places.
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("Arabic: switched by hand on the same page, and remembered", async ({ page, isMobile }) => {
  await page.goto("/en/movies?genre=18");
  if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "العربية" }).last().click();
  await expect(page).toHaveURL(/\/ar\/movies\?genre=18$/);
  await expect(page.getByRole("heading", { level: 1, name: "الأفلام" })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL(/\/ar$/);
});

test.describe("a browser in Arabic", () => {
  test.use({ locale: "ar-EG" });
  test("gets the Arabic site", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
  });
});

test("the other languages of a page are named, and the sitemap has Arabic", async ({ page, request }) => {
  await page.goto("/ar/movies");
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/movies$/);
  await expect(page.locator('link[rel="alternate"][hreflang="ar"]')).toHaveAttribute("href", /\/ar\/movies$/);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/ar/movies");
});

test("the Arabic letters are only loaded on Arabic pages", async ({ page }) => {
  const loaded = () => page.evaluate(async () => (await document.fonts.ready, [...document.fonts].filter((f) => f.status === "loaded" && /arabic/i.test(f.family)).length));
  await page.goto("/en/about");
  expect(await loaded()).toBe(0);
  await page.goto("/ar/about");
  await expect.poll(loaded).toBeGreaterThan(0);
});

test("rows start on the right and follow the arrow keys as seen", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ar/theater/movie/101");
  const row = page.locator(".rail").last();
  await row.scrollIntoViewIfNeeded();
  expect(await row.evaluate((el) => el.scrollLeft)).toBe(0);
  const cards = row.getByRole("link");
  const [first, second] = [(await cards.nth(0).boundingBox())!, (await row.locator("article").nth(1).boundingBox())!];
  expect(second.x).toBeLessThan(first.x);
  if (isMobile) return;
  await page.waitForLoadState("networkidle");
  await cards.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(row.locator("article").nth(1).getByRole("link").first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cards.first()).toBeFocused();
});

test("a search for an Arabic word, and a missing page, speak Arabic", async ({ page }) => {
  await page.goto(`/ar/search?q=${encodeURIComponent("الفانوس")}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("الفانوس");
  await expect(page.getByRole("searchbox").first()).toHaveValue("الفانوس");
});

test.describe("an address without a page", () => {
  test.use({ allowErrors: [/404/] });
  test("says so in Arabic", async ({ page }) => {
    await page.goto("/ar/nothing/here");
    await expect(page.getByRole("heading", { name: "لا شيء يُعرض على هذا العنوان" })).toBeVisible();
  });
});

test("a missing Arabic synopsis falls back to the English one, with a note", async ({ page }) => {
  await page.goto("/ar/movie/105");
  const synopsis = page.locator("main").getByText("Invented synopsis for", { exact: false }).first();
  await expect(synopsis).toBeVisible();
  expect(await synopsis.evaluate((el) => { const s = getComputedStyle(el); return [s.direction, s.textAlign]; })).toEqual(["ltr", "right"]);
});
