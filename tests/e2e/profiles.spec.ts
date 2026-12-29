import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/** Presses the card itself, once it lies still. */
const press = async (page: Page, name: string) => {
  const radio = page.getByRole("radio", { name });
  await page.locator(".fan-card").filter({ has: radio }).click();
  await expect(radio).toBeChecked();
};
const create = async (page: Page, name: string, avatar: string) => {
  await page.goto("/en/profiles/new");
  await press(page, avatar);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page).toHaveURL(/\/en$/);
};
const save = async (page: Page, id: number) => {
  await page.goto(`/en/movie/${id}`);
  const heart = page.getByRole("button", { name: "Favorite", exact: true });
  await heart.click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
};
const favorites = async (page: Page, count: number) => {
  await page.goto("/en/favorites");
  if (count) await expect(page.locator("article.card")).toHaveCount(count);
  else await expect(page.getByRole("heading", { name: /no favorites|empty/i })).toBeVisible();
};

test("the first profile keeps what was saved, the next has its own lists, and deleting asks first", async ({ page }) => {
  await save(page, 115);
  await create(page, "Ada", "Reel");
  await favorites(page, 1);
  await create(page, "Bo", "Mask");
  await favorites(page, 0);
  await save(page, 111);
  await save(page, 112);
  await favorites(page, 2);

  await page.goto("/en/profiles");
  await expect(page.getByRole("radio", { name: "Bo" })).toBeChecked();
  await page.getByRole("radio", { name: "Bo" }).press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "Ada" })).toBeChecked();
  await favorites(page, 1);

  // Film positions are not loaded on this page, and must still go with the profile.
  await page.evaluate(() => {
    const { list } = JSON.parse(localStorage.getItem("rideau:profiles:v1")!);
    localStorage.setItem(`rideau:watching:v1:${list[1].id}`, "[]");
  });
  await page.goto("/en/profiles");
  await press(page, "Bo");
  await page.getByRole("button", { name: "Delete Bo" }).click();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("radio")).toHaveCount(2);
  await page.getByRole("button", { name: "Delete Bo" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("radio")).toHaveCount(1);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /:v1:/.test(key)))).toEqual([]);
  await favorites(page, 1);
});

test("a profile needs a name, and the avatars work with the arrow keys", async ({ page }) => {
  await page.goto("/en/profiles/new");
  await page.getByRole("button", { name: "Create profile" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Give the profile a name.");
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).toBeFocused();
  const group = page.getByRole("group", { name: "Avatar" });
  await expect(group.getByRole("radio")).toHaveCount(8);
  await group.getByRole("radio", { name: "Curtain" }).press("ArrowRight");
  await expect(group.getByRole("radio", { name: "Ticket" })).toBeChecked();
  await expect(group.getByRole("radio", { name: "Ticket" })).toBeFocused();
});

test("the fan fits a phone of 320 pixels and is open from the start with reduced motion", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/ar/profiles/new");
  const cards = page.locator(".fan-card");
  await expect(cards).toHaveCount(8);
  expect(await cards.first().evaluate((card) => getComputedStyle(card).animationName)).toBe("none");
  for (const box of await cards.evaluateAll((all) => all.map((card) => card.getBoundingClientRect().toJSON()))) {
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(320);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
