import { expect, test } from "./fixtures";

const WORDS = {
  en: { menu: "Open menu", space: "Your space", logIn: "Log in", signUp: "Create account", create: "Create your profile", light: "Light mode", google: /Continue with Google/, off: "Accounts are unavailable at the moment. Try again later." },
  ar: { menu: "فتح القائمة", space: "مساحتك", logIn: "تسجيل الدخول", signUp: "إنشاء حساب", create: "أنشئ ملفك الشخصي", light: "الوضع الفاتح", google: /Google|جوجل|غوغل/, off: "الحسابات غير متاحة حاليًا. حاول لاحقًا." },
} as const;

for (const lang of ["en", "ar"] as const) test(`the menu has the login beside the profile, and a new account shows Google and its fields, ${lang}`, async ({ page, context, isMobile }) => {
  const words = WORDS[lang];
  // Who once chose light gets the dark site too.
  await context.addCookies([{ name: "rideau_theme", value: "light", url: "http://localhost:3100" }]);
  await page.goto(`/${lang}/about`);
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
  await page.getByRole("button", { name: isMobile ? words.menu : words.space }).click();
  const menu = page.locator(isMobile ? "#site-menu" : "#profile-menu");
  await expect(menu.getByText(words.light)).toHaveCount(0);
  const logIn = menu.getByRole("link", { name: words.logIn });
  await expect(logIn).toHaveCount(1);
  await page.waitForTimeout(500);
  const [a, b] = [(await logIn.boundingBox())!, (await menu.getByRole("link", { name: words.create }).boundingBox())!];
  expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThanOrEqual(1);
  // The name of the line stays on one line beside the login.
  if (!isMobile) expect((await menu.getByText(words.create).boundingBox())!.height).toBeLessThan(30);

  await menu.getByRole("link", { name: words.signUp }).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/signup`));
  await expect(page.getByRole("main").getByRole("button", { name: words.google })).toBeVisible();
  for (const name of ["name", "email", "password"]) await expect(page.locator(`input[name="${name}"]`)).toBeVisible();
  // These tests run without a database, which the page says itself.
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(words.off);
});

for (const path of ["/en/login", "/ar/signup"]) test(`the form stands in the middle of the page, ${path}`, async ({ page }) => {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  // No header, only the logo in the corner. It leads to the homepage, where the header is back.
  await expect(page.getByRole("banner")).toHaveCount(0);
  await expect(page.locator(".bottom-nav")).toHaveCount(0);
  const box = (await page.locator("main [data-enter]").boundingBox())!;
  const width = await page.evaluate(() => document.documentElement.clientWidth);
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThanOrEqual(1);
  // On a wide screen the film ends where the form begins, whichever side it stands on.
  if (width >= 1024) {
    const film = (await page.locator(".entry-shade").boundingBox())!;
    const shared = Math.min(film.x + film.width, box.x + box.width) - Math.max(film.x, box.x);
    expect(shared).toBeLessThanOrEqual(30);
    expect(film.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  await page.locator("main a").first().click();
  await expect(page.locator(".site-header")).toBeVisible();
});

test("the switch goes between logging in and a new account, and a filled field keeps its name in view", async ({ page }) => {
  await page.goto("/en/login");
  await page.waitForLoadState("networkidle");
  await page.getByRole("main").getByRole("link", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/en\/signup/);
  await page.getByLabel("Email address").fill("ada@example.com");
  const input = (await page.getByLabel("Email address").boundingBox())!;
  await expect.poll(async () => {
    const name = (await page.getByText("Email address", { exact: true }).boundingBox())!;
    return name.y + name.height / 2 < input.y;
  }).toBe(true);
  await page.getByRole("button", { name: "Change avatar" }).click();
  await expect(page.getByRole("button", { name: "Make your own" })).toBeVisible();
});

test("the switch stays on the page, what was typed stays, and the films can be stopped", async ({ page }) => {
  await page.goto("/en/login");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => { (window as unknown as { same: boolean }).same = true; });
  await page.getByLabel("Email address").fill("ada@example.com");
  await page.getByRole("main").getByRole("link", { name: "Create account" }).click();
  await expect(page.getByLabel("Profile name")).toBeVisible();
  await expect(page).toHaveTitle(/^Create your account/);
  await expect(page.getByLabel("Email address")).toHaveValue("ada@example.com");
  expect(await page.evaluate(() => (window as unknown as { same?: boolean }).same)).toBe(true);
  await page.getByRole("button", { name: "Pause rotation" }).click();
  await expect(page.getByRole("button", { name: "Resume rotation" })).toBeVisible();
});
