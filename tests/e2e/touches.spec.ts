import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const list = [115, 114, 113, 112, 111].map((id) => ({ id, type: "movie" }));

async function fill(page: Page) {
  for (const { id } of list) {
    await page.goto(`/en/movie/${id}`);
    const add = page.locator("main").getByRole("button", { name: "My List", exact: true }).first();
    await add.click();
    await expect(add).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("/en/my-list");
  await expect(page.locator("article.card")).toHaveCount(list.length);
}

/** Keeps every animation that is started from code, and what it moved. */
const record = (page: Page) => page.evaluate(() => {
  const seen: { on: string; props: string[] }[] = [];
  Object.assign(window, { seen });
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (frames, options) {
    seen.push({ on: this.className?.toString() || (this as HTMLElement).dataset?.key || (this as HTMLElement).inert ? `${this.className || (this.hasAttribute("inert") ? "ghost" : "entry")}` : this.tagName, props: [...new Set(([frames].flat() as Keyframe[]).flatMap((frame) => Object.keys(frame)))] });
    return animate.call(this, frames, options);
  };
});
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: { on: string; props: string[] }[] }).seen);

test("a removed title shrinks away, the others close up, and Undo brings it back", async ({ page }) => {
  await fill(page);
  await record(page);
  await page.locator("article.card").first().getByRole("button", { name: /^Remove .+ from My List$/ }).click();
  await expect(page.locator("article.card")).toHaveCount(list.length - 1);
  const moved = (await seen(page)).filter(({ on }) => on === "ghost" || on === "entry");
  expect(moved.filter(({ on }) => on === "ghost")).toHaveLength(1);
  expect(moved.some(({ on }) => on === "entry")).toBe(true);
  for (const { props } of moved) expect(props.every((prop) => ["transform", "opacity"].includes(prop))).toBe(true);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("article.card")).toHaveCount(list.length);
  await expect(page.locator("main [inert]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("a press leaves a ring that goes by itself, and none with reduced motion", async ({ page }) => {
  await page.goto("/en/my-list");
  await record(page);
  await page.getByRole("contentinfo").getByRole("link", { name: "Terms" }).click();
  expect((await seen(page)).some(({ on }) => on === "tap-ring")).toBe(true);
  await expect(page).toHaveURL(/\/en\/terms$/);
  await expect(page.locator(".tap-ring")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/en\/privacy$/);
  expect((await seen(page)).filter(({ on }) => on === "tap-ring")).toHaveLength(1);
});

test("pages slide the way the link points", async ({ page }) => {
  await page.goto("/en/favorites");
  const tabs = page.locator("main").getByRole("navigation", { name: "Your library" });
  await page.evaluate(() => new MutationObserver(() => { const { way } = document.documentElement.dataset; if (way) document.body.dataset.went = way; }).observe(document.documentElement, { attributes: true }));
  await tabs.getByRole("link", { name: "My List" }).click();
  await expect(page).toHaveURL(/my-list$/);
  await expect(page.locator("body")).toHaveAttribute("data-went", "back");
  await expect(page.locator("html")).not.toHaveAttribute("data-way");
  await tabs.getByRole("link", { name: "Favorites" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-went", "on");
});

test("an avatar is put together from parts", async ({ page }) => {
  await page.goto("/en/profiles/new");
  await page.getByRole("button", { name: "Make your own" }).click();
  await expect(page.getByRole("tab")).toHaveCount(4);
  await page.getByRole("tab", { name: "Face" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Hair" })).toHaveAttribute("aria-selected", "true");
  const figure = page.locator(".builder-figure");
  const before = await figure.innerHTML();
  await page.getByRole("tabpanel").getByRole("radio").nth(3).check({ force: true });
  expect(await figure.innerHTML()).not.toBe(before);
  // The cards come back, and what was made is kept.
  const made = await figure.innerHTML();
  await page.getByRole("button", { name: "Choose a ready-made card" }).or(page.locator("button", { hasText: /ready/i })).first().click();
  await expect(page.locator(".fan-card")).toHaveCount(8);
  await page.getByRole("button", { name: "Make your own" }).click();
  expect(await figure.innerHTML()).toBe(made);
});
