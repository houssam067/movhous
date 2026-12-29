import type { Page } from "@playwright/test";
import { expect as base, test } from "./fixtures";

const expect = base.configure({ timeout: 15_000 });
test.describe.configure({ timeout: 60_000 });

const player = (page: Page) => page.getByRole("region", { name: /Video player/ });
const lines = (page: Page) => page.locator("[data-subtitles]");
const jump = (page: Page, to: number) => player(page).locator("video").evaluate((v: HTMLVideoElement, t) => { v.pause(); v.currentTime = t; }, to);

async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect.poll(() => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(100);
}
async function openMenu(page: Page, name: string | RegExp) {
  await player(page).getByRole("button", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(player(page).getByRole("button", { name: "Close" })).toBeVisible();
}

test("subtitles can be moved in time, and the film remembers it", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await openMenu(page, "Subtitles");
  await player(page).getByRole("button", { name: "English" }).click();
  await jump(page, 110);
  await expect(lines(page)).toHaveText("This blade has a dark past.");
  const later = player(page).getByRole("button", { name: "Later" });
  for (let i = 0; i < 20; i++) await later.click();
  await expect(player(page).getByText("Moved by +10.0 s")).toBeVisible();
  // The film stands still, and the line is already gone.
  await expect(lines(page)).toHaveCount(0);
  await jump(page, 120);
  await expect(lines(page)).toHaveText("This blade has a dark past.");
  await page.reload();
  await expect.poll(() => player(page).locator("video").evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(100);
  await jump(page, 120);
  await expect(lines(page)).toHaveText("This blade has a dark past.");
  await openMenu(page, "Subtitles");
  await player(page).getByRole("button", { name: "Reset" }).click();
  await jump(page, 110);
  await expect(lines(page)).toHaveText("This blade has a dark past.");
});

test("subtitles can stand at the top", async ({ page }) => {
  await ready(page, "/en/watch/movie/45745");
  await openMenu(page, "Subtitles");
  await player(page).getByRole("button", { name: "Arabic" }).click();
  await player(page).getByRole("button", { name: "Top" }).click();
  await page.keyboard.press("Escape");
  await jump(page, 110);
  await expect(lines(page)).toHaveAttribute("dir", "rtl");
  const [text, stage] = [(await lines(page).boundingBox())!, (await player(page).boundingBox())!];
  expect(text.y + text.height).toBeLessThan(stage.y + stage.height / 2);
});

test("the next episode waits when someone prefers that", async ({ page }) => {
  await ready(page, "/en/watch/tv/33050/1/1");
  await openMenu(page, /^Quality/);
  await player(page).getByRole("button", { name: "Waits for me" }).click();
  await page.keyboard.press("Escape");
  await player(page).locator("video").evaluate((v: HTMLVideoElement) => { v.currentTime = 129; void v.play(); });
  await expect(page.getByRole("button", { name: "Next episode", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Next episode in/ })).toHaveCount(0);
});

test.describe("when the files do not play", () => {
  test.use({ allowErrors: [/Failed to load resource/] });
  const embed = /^https:\/\/www\.youtube-nocookie\.com\/embed\//;

  async function openOutside(page: Page, available: boolean) {
    await page.route(/^https:\/\/upload\.wikimedia\.org\//, (route) => route.fulfill({ status: 503 }));
    await page.route(embed, (route) => route.fulfill({ contentType: "text/html", body: "<p>Outside player</p>" }));
    await page.route(/\/api\/embed\//, (route) => route.fulfill({ json: { available } }));
    await page.goto("/en/watch/movie/45745");
    await page.getByRole("button", { name: "Use the YouTube player" }).click();
  }

  test("the player of the official upload takes over", async ({ page }) => {
    await openOutside(page, true);
    const frame = player(page).locator("iframe");
    await expect(frame).toHaveAttribute("src", /\/embed\/eRsGyueVLvQ\?/);
    await expect(frame).not.toHaveAttribute("sandbox", /popups|top-navigation/);
    await expect(player(page).frameLocator("iframe").getByText("Outside player")).toBeVisible();
    await expect(page.getByRole("group", { name: "Subtitles" })).toHaveCount(0);
  });

  test("a film that is gone there too says so", async ({ page }) => {
    await openOutside(page, false);
    await expect(page.getByText(/YouTube did not answer, or no longer has this film/)).toBeVisible();
    await expect(player(page).locator("iframe")).toHaveCount(0);
  });
});

test("only listed films have an outside player to ask about", async ({ request }) => {
  expect((await request.get("/api/embed/movie/101")).status()).toBe(404);
  expect((await request.get("/api/embed/person/1")).status()).toBe(400);
});
