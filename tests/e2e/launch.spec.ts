import { expect, test } from "./fixtures";

test.describe("addresses that lead nowhere", () => {
  // The browser reports the answer 404, which is the right one here.
  test.use({ allowErrors: [/status of 404 .*\/en\/nothing-here/] });
  test("an address that leads nowhere says so, in its title too", async ({ page }) => {
    for (const path of ["/en/nothing-here", "/en/movie/999999999"]) {
      await page.goto(path);
      await expect(page).toHaveTitle("Nothing is showing at this address | MOVhous");
      await expect(page.getByRole("link", { name: "Go to the homepage" })).toBeVisible();
    }
  });
});

test("the footer has the year of today", async ({ page }) => {
  // In Arabic, invisible marks stand around a number that is put into a text.
  for (const lang of ["en", "ar"]) {
    await page.goto(`/${lang}/about`);
    await expect(page.getByRole("contentinfo")).toContainText(new RegExp(`© \\W?${new Date().getFullYear()}\\W? MOVhous`));
  }
});

test("a program that fills in the hidden field cannot sign up or ask for a link", async ({ page, baseURL }) => {
  await page.goto("/en/signup");
  await expect(page.locator("input[name=website]")).toHaveAttribute("tabindex", "-1");
  for (const path of ["signup", "forgot"]) {
    const send = (website: string) => page.request.post(`/api/account/${path}`, { headers: { Origin: baseURL! }, data: { email: "ada@example.com", password: "long enough words", name: "Ada", avatar: "curtain", website } });
    expect((await send("https://spam.example")).status()).toBe(400);
    expect((await send("")).status()).not.toBe(400);
  }
});
