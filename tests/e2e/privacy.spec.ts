import { expect, test } from "./fixtures";

test("the privacy page is linked in the footer, in both languages, and says when no contact is set", async ({ page }) => {
  await page.goto("/en/about");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Privacy" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Cookies" })).toBeVisible();
  await expect(page.getByText("has not entered a contact address yet")).toBeVisible();
  await page.goto("/ar/privacy");
  await expect(page.getByRole("heading", { level: 1, name: "الخصوصية" })).toBeVisible();
});

test("the site is called MOVhous, also where only programs look", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("banner").getByRole("link", { name: "MOVhous, home page" })).toBeVisible();
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute("content", "MOVhous");
  expect(await page.locator("body").innerText()).not.toMatch(/rideau/i);
  // Two logos on a page must not share the name of a gradient.
  const ids = await page.locator("linearGradient[id]").evaluateAll((all) => all.map((g) => g.id));
  expect(new Set(ids).size).toBe(ids.length);
});
