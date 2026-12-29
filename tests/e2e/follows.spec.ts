import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
/** Series 104 of the fixtures had an episode five days ago, and has the next one in 2099. */
const followed = (page: Page, seen: string) =>
  page.addInitScript((value) => { if (!localStorage.getItem("rideau:follows:v1")) localStorage.setItem("rideau:follows:v1", value); },
    JSON.stringify([{ title: { type: "tv", id: 104, title: "Followed Show", year: 2020, poster: null, backdrop: null, rating: null, savedAt: 1 }, seen }]));
const bell = (page: Page) => page.getByRole("banner").getByRole("button", { name: /^New episodes/ });

test("a series is followed from its page, apart from the list, and stays followed", async ({ page }) => {
  await page.goto("/en/tv/104");
  const button = page.getByRole("button", { name: "Follow", exact: true });
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "My List", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.goto("/en/movie/115");
  await expect(page.getByRole("button", { name: "Favorite", exact: true })).toBeVisible();
  await expect(button).toHaveCount(0);
});

test("the bell counts what came out, names the next date, and is quiet once it is seen", async ({ page }) => {
  await followed(page, day(10));
  await page.goto("/en");
  await expect(bell(page)).toHaveAccessibleName("New episodes: 1 not seen");
  await bell(page).click();
  const sheet = page.getByRole("dialog", { name: "New episodes" });
  await expect(sheet.getByText("S2 E3")).toBeVisible();
  await expect(sheet.getByText("Next: S2 E5, March 4, 2099")).toBeVisible();
  expect((await new AxeBuilder({ page }).include("dialog.sheet").analyze()).violations.map((v) => v.id)).toEqual([]);
  await sheet.getByRole("button", { name: "Mark all as seen" }).click();
  await expect(sheet.getByText("Nothing new since you last looked.")).toBeVisible();
  await page.reload();
  await bell(page).click();
  await expect(sheet.getByText("Nothing new since you last looked.")).toBeVisible();
  await sheet.getByRole("button", { name: "Unfollow Followed Show" }).click();
  await expect(sheet.getByText("You do not follow a series yet")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click({ force: true }).catch(() => {});
});

test("nothing is new on the day one starts to follow, and a failure is said", async ({ page }) => {
  await followed(page, day(0));
  await page.goto("/en");
  await expect(bell(page)).toHaveAccessibleName("New episodes");
  await page.evaluate(() => localStorage.setItem("rideau:follows:v1", localStorage.getItem("rideau:follows:v1")!.replace(/"id":104/, '"id":999999')));
  await page.route("**/api/follows?**", (route) => route.fulfill({ json: { today: day(0), shows: [] } }));
  await page.reload();
  await bell(page).click();
  await expect(page.getByText("The dates could not be loaded.")).toBeVisible();
});

test("suggestions say where they come from, leave out what is known, and can be turned off", async ({ page }) => {
  await page.goto("/en/for-you");
  await expect(page.getByRole("heading", { name: "Nothing to go on yet" })).toBeVisible();
  await followed(page, day(0));
  await page.goto("/en/for-you");
  const cards = page.getByRole("main").locator("article.card");
  await expect(cards.first().getByText("Because you follow Followed Show")).toBeVisible();
  await expect(page.getByRole("main").locator("article.card a[href*='/tv/104']")).toHaveCount(0);
  await page.goto("/en");
  const row = page.getByRole("heading", { name: "Because you follow Followed Show" });
  await expect(row).toBeVisible();
  await page.goto("/en/for-you");
  await page.getByRole("switch", { name: "Suggestions" }).click();
  await expect(page.getByRole("heading", { name: "Suggestions are off" })).toBeVisible();
  await expect(cards).toHaveCount(0);
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(row).toHaveCount(0);
});
