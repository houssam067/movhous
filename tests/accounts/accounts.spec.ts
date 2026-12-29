import { randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import pg from "pg";
import { expect, test } from "../e2e/fixtures";
import { stubNetwork } from "../e2e/network";

const PASSWORD = "a long enough one";
let count = 0;
const newEmail = () => `test-${process.pid}-${Date.now()}-${count++}@example.com`;

async function inTestDatabase(sql: string, values: unknown[] = []) {
  if (new URL(process.env.DATABASE_URL!).pathname !== "/rideau_test") throw new Error("Not the test database.");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(sql, values);
  await client.end();
}
// All tests come from one address and make more accounts than one address may in an hour.
test.beforeEach(() => inTestDatabase("DELETE FROM attempts"));

/** The fields are behind the email button. A press before the page has started is simply made again. */
async function openEmail(page: Page) {
  const email = page.getByRole("button", { name: /^(Continue with email|المتابعة بالبريد)/ });
  await expect(async () => {
    if ((await email.getAttribute("aria-expanded")) !== "true") await email.click();
    await expect(page.locator('input[name="email"]')).toBeVisible({ timeout: 1000 });
  }).toPass();
}
async function signUp(page: Page, email: string, name = "Ada") {
  await page.goto("/en/signup");
  await openEmail(page);
  await page.getByRole("textbox", { name: "Profile name" }).fill(name);
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
}
async function logIn(page: Page, email: string, password = PASSWORD, path = "/en/login") {
  await page.goto(path);
  await openEmail(page);
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
}
/** Saves a favorite, and waits until the server has it when there is an account. */
async function save(page: Page, id: number, synced = true) {
  await page.goto(`/en/movie/${id}`);
  const heart = page.getByRole("button", { name: "Favorite", exact: true });
  const sent = synced ? page.waitForResponse((r) => r.url().endsWith("/sync") && (r.request().postData() ?? "").includes(`"list":"favorites"`)) : null;
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await sent;
}
const favorites = async (page: Page, n: number) => {
  await page.goto("/en/favorites");
  await expect(page.locator("article.card")).toHaveCount(n);
};
async function otherBrowser(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await stubNetwork(page);
  // As in the fixtures: the page may be there twice until Next.js has moved it into place.
  const goto = page.goto.bind(page);
  page.goto = async (...args) => {
    const response = await goto(...args);
    await expect(page.locator('body > div[hidden][id^="S:"] :is(h1, article)')).toHaveCount(0);
    return response;
  };
  return page;
}
const accountKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).filter((key) => /account|synced|@|[0-9a-f]{8}-/.test(key) && !key.includes("import")));

test("an account is made, and its lists follow to another browser and back", async ({ page, browser }) => {
  const email = newEmail();
  await signUp(page, email);
  await expect(page).toHaveURL(/\/en$/);
  await save(page, 115);
  const other = await otherBrowser(browser);
  await logIn(other, email);
  await expect(other).toHaveURL(/\/en$/);
  await favorites(other, 1);
  await save(other, 111);
  await favorites(page, 2);
  await other.context().close();
});

test("lists from before the account come along only when asked, and the browser keeps its own", async ({ page }) => {
  await save(page, 115, false);
  await signUp(page, newEmail());
  await expect(page.getByRole("heading", { name: "Bring your lists along?" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/favorites");
  await expect(page.locator("article.card")).toHaveCount(0);
  await page.goto("/en/account");
  await page.getByRole("button", { name: "Add to my account" }).click();
  await expect(page.getByText("Your lists are in your account")).toBeVisible();
  await favorites(page, 1);
  await page.goto("/en/account");
  await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/en$/);
  expect(await accountKeys(page)).toEqual([]);
  await favorites(page, 1);
});

test.describe("wrong logins", () => {
  test.use({ allowErrors: [/401/] });
  test("a wrong email and a wrong password read the same, and only pages of this site come after", async ({ page, browser }) => {
  const email = newEmail();
  const other = await otherBrowser(browser);
  await signUp(other, email);
  await expect(other).toHaveURL(/\/en$/);
  await other.context().close();
  const alert = page.getByRole("main").getByRole("alert");
  await logIn(page, newEmail(), "not the right one", "/en/login?next=//evil.example");
  await expect(alert).toHaveText("The email address or the password is not right.");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(alert).toHaveText("The email address or the password is not right.");
  await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/localhost:\d+\/en$/);
  await page.goto("/en/login");
  await expect(page).toHaveURL(/\/en\/account$/);
  });
});
test.describe("refused logins", () => {
  test.use({ allowErrors: [/40[19]|429/] });
  test("an email that is taken is refused without losing what was typed", async ({ page }) => {
    const email = newEmail();
    await signUp(page, email);
    await expect(page).toHaveURL(/\/en$/);
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await signUp(page, email, "Bo");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("This email address cannot be used");
    await expect(page.getByRole("textbox", { name: "Profile name" })).toHaveValue("Bo");
  });
});

test("profiles belong to the account, and the last one stays", async ({ page }) => {
  await signUp(page, newEmail());
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/profiles");
  await expect(page.getByText("Saved in your account.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete Ada" })).toHaveCount(0);
  await page.goto("/en/profiles/new");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Bo");
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await save(page, 115);
  await page.goto("/en/profiles");
  await page.getByRole("radio", { name: "Bo" }).press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Ada" })).toBeChecked();
  await page.goto("/en/favorites");
  await expect(page.locator("article.card")).toHaveCount(0);
  await page.goto("/en/profiles");
  await page.getByRole("button", { name: "Delete Ada" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("radio")).toHaveCount(1);
  await favorites(page, 1);
});

test("the sign-in page answers while someone types, and remembers the button that was used", async ({ page }) => {
  const email = newEmail();
  await page.goto("/en/login");
  // Without keys from Google and Apple the two buttons only say what is coming.
  for (const name of ["Google", "Apple"]) await expect(page.getByRole("button", { name: `Continue with ${name} Soon` })).toBeDisabled();
  await expect(page.getByText("Last used")).toHaveCount(0);
  await page.goto("/en/signup");
  await openEmail(page);
  await page.getByRole("textbox", { name: "Email address" }).fill("ada");
  await page.getByLabel("Password", { exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Enter an email address, such as name@example.com.");
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await expect(page.getByText("This looks like an email address.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("sesame");
  await expect(page.getByText("Characters still needed: 4")).toBeVisible();
  await signUp(page, email);
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/account");
  await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/login");
  await expect(page.getByRole("button", { name: "Continue with email Last used" })).toBeVisible();
});

test("an avatar of one's own belongs to the account, and can be changed", async ({ page, browser }) => {
  const email = newEmail();
  await signUp(page, email);
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/profiles");
  await page.getByRole("button", { name: "Change avatar" }).click();
  await page.getByRole("button", { name: "Make your own" }).click();
  await page.getByRole("radio", { name: "Winking" }).check({ force: true });
  await page.getByRole("tab", { name: "Extras" }).click();
  await page.getByRole("radio", { name: "Beret" }).check({ force: true });
  await page.getByRole("button", { name: "Save avatar" }).click();
  await expect(page.getByText("Your new avatar is saved")).toBeVisible();
  const other = await otherBrowser(browser);
  await logIn(other, email);
  await expect(other).toHaveURL(/\/en$/);
  expect(await other.evaluate(() => Object.entries(localStorage).find(([key]) => key.includes("profiles") && key.includes("@"))?.[1])).toMatch(/"avatar":"me230010530"|"avatar":"me2300\d+"/);
  await other.context().close();
});

test("the password changes, the data downloads, and the account goes with a password and a tick", async ({ page }) => {
  const email = newEmail();
  await signUp(page, email);
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/account");
  await page.getByLabel("Current password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("New password", { exact: true }).fill("another long one");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password was changed")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("movhous-account.json");
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel("Password", { exact: true }).fill("another long one");
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByText("Tick the box to confirm.")).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/en$/);
  expect(await accountKeys(page)).toEqual([]);
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/login\?next=/);
});

test.describe("without the server", () => {
  test.use({ allowErrors: [/503|Failed to load/] });
  test("lists still work, and are sent when it is back", async ({ page, browser }) => {
    const email = newEmail();
    await signUp(page, email);
    await expect(page).toHaveURL(/\/en$/);
    await page.route("**/api/account/**", (route) => route.fulfill({ status: 503, json: { error: "off" } }));
    await save(page, 115, false);
    await page.goto("/en/account");
    await page.getByRole("main").getByRole("button", { name: "Log out" }).click();
    await expect(page.getByText("you are still logged in")).toBeVisible();
    await page.unroute("**/api/account/**");
    const sent = page.waitForResponse((r) => r.url().endsWith("/sync") && (r.request().postData() ?? "").includes(`"list":"favorites"`));
    await page.goto("/en");
    await sent;
    const other = await otherBrowser(browser);
    await logIn(other, email);
    await expect(other).toHaveURL(/\/en$/);
    await favorites(other, 1);
    await other.context().close();
  });
});

test("followed series belong to the account that follows them", async ({ page, browser }) => {
  const follow = async (on: Page, id: number) => {
    await on.goto(`/en/tv/${id}`);
    const sent = on.waitForResponse((r) => r.url().endsWith("/sync") && (r.request().postData() ?? "").includes(`"list":"follows"`));
    await on.getByRole("button", { name: "Follow", exact: true }).click();
    await sent;
  };
  const followed = async (on: Page, n: number) => {
    await on.goto("/en");
    await on.getByRole("banner").getByRole("button", { name: /^New episodes/ }).click();
    await expect(on.getByRole("dialog").getByRole("button", { name: /^Unfollow/ })).toHaveCount(n);
  };
  const email = newEmail();
  await signUp(page, email);
  await expect(page).toHaveURL(/\/en$/);
  await follow(page, 104);
  const other = await otherBrowser(browser);
  await signUp(other, newEmail(), "Bo");
  await expect(other).toHaveURL(/\/en$/);
  await followed(other, 0);
  await other.context().close();
  const again = await otherBrowser(browser);
  await logIn(again, email);
  await expect(again).toHaveURL(/\/en$/);
  await followed(again, 1);
  await again.context().close();
});

/** Puts a link into the test database, the way the server does, since this public build has no mail server. */
async function resetLink(email: string) {
  const token = randomBytes(32).toString("base64url");
  await inTestDatabase("INSERT INTO password_resets SELECT sha256($1::bytea), id, now() + interval '30 minutes' FROM users WHERE email = $2", [Buffer.from(token), email]);
  return `/en/reset#${token}`;
}

test.describe("a forgotten password", () => {
  test.use({ allowErrors: [/401|410/] });
  test("is replaced through a link, which works once and logs every browser out", async ({ page, browser }) => {
    const email = newEmail();
    const other = await otherBrowser(browser);
    await signUp(other, email);
    await expect(other).toHaveURL(/\/en$/);
    const link = await resetLink(email);
    await page.goto(link);
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Save the new password" }).click();
    await expect(page.getByText("Use at least 10 characters.")).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("a brand new password");
    await page.getByRole("button", { name: "Save the new password" }).click();
    await expect(page).toHaveURL(/\/en\/login$/);
    await expect(page.getByText("Your password was changed. Log in with the new one.")).toBeVisible();
    await other.goto("/en/account");
    await expect(other).toHaveURL(/\/en\/login/);
    await other.context().close();
    await logIn(page, email, "a brand new password");
    await expect(page).toHaveURL(/\/en$/);
    await page.goto(link);
    await page.getByLabel("New password", { exact: true }).fill("yet another password");
    await page.getByRole("button", { name: "Save the new password" }).click();
    await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/en/forgot");
  });
});

test("a public site without a mail server says so, and the login page leads there", async ({ page }) => {
  await page.goto("/en/login");
  await openEmail(page);
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Password reset is not available" })).toBeVisible();
  await page.goto("/en/reset#broken");
  await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
  await page.goto("/en/signup");
  await expect(page.getByRole("main").getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/en/privacy");
  await expect(page.getByRole("main").getByRole("link", { name: "Terms" })).toHaveAttribute("href", "/en/terms");
});

for (const [lang, theme] of [["en", "dark"], ["ar", "light"]] as const) {
  test(`the account pages are accessible and fit, ${lang} ${theme}`, async ({ page, context }) => {
    await context.addCookies([{ name: "rideau_theme", value: theme, url: "http://localhost:3101" }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const check = async () => {
      expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    };
    for (const path of ["login", "signup", "forgot", "reset#" + "x".repeat(43), "privacy", "terms", "for-you"]) {
      await page.goto(`/${lang}/${path}`);
      await check();
      if (path !== "login" && path !== "signup") continue;
      await openEmail(page);
      await check();
      if (path === "login") continue;
      await page.getByRole("button", { name: /^(Make your own|صمّم)/ }).click();
      await expect(page.getByRole("tablist")).toBeVisible();
      await check();
    }
    await signUp(page, newEmail());
    await expect(page).toHaveURL(/\/en$/);
    await page.goto(`/${lang}/account`);
    await page.getByRole("button", { name: /Delete account|حذف الحساب/ }).click();
    await check();
  });
}
