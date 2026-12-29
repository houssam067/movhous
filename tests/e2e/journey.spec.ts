import { expect, test } from "./fixtures";

test("main journey: search, details, trailer, My List, refresh, mood", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("region", { name: "Trending today" })).toBeVisible();

  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox").fill("copper tide 117");
  await page.getByRole("option", { name: /Copper Tide 117.*Movie/ }).click();
  await expect(page).toHaveURL(/\/en\/movie\/117-copper-tide-117$/);
  const details = page.getByRole("dialog", { name: "Copper Tide 117" });
  await expect(details).toBeVisible();

  await details.getByRole("link", { name: "Trailer", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/theater\/movie\/117/);
  await expect(page.locator('[data-status="ready"]')).toBeVisible();
  await page.keyboard.press("k");
  await expect.poll(() => page.evaluate(() => (window as never as { __player: { calls: string[] } }).__player.calls)).toContain("play");

  const save = page.getByRole("button", { name: "My List", exact: true });
  await save.click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Added to My List");
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.goto("/en/my-list");
  await expect(page.getByRole("link", { name: "Copper Tide 117", exact: true })).toBeVisible();

  await page.goto("/en/discover");
  await page.getByRole("link", { name: /^Mind-Bending/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Mind-Bending" })).toBeVisible();
  await page.getByText("How this list is made").click();
  await expect(page.getByText(/time travel/)).toBeVisible();
  await page.locator("main article").first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/en\/movie\/\d+/);
  await expect(page.getByRole("heading", { name: "Trailers and clips" })).toBeVisible();
});
