import { expect, test } from "./fixtures";

test("the header shows the measured time, and says when the connection is slow or gone", async ({ page, context }) => {
  let wait = 0;
  await page.route(/\?ping=/, async (route) => {
    if (wait) await new Promise((done) => setTimeout(done, wait));
    await route.fallback().catch(() => {});
  });
  await page.goto("/en/about");
  const button = page.getByRole("button", { name: /^Connection: / });
  const line = button.locator("svg");
  await expect(line).toHaveAttribute("data-ping", "waiting");
  const place = await button.boundingBox();
  await expect(line).toHaveAttribute("data-ping", "fast", { timeout: 15_000 });
  await expect(button).toHaveText(/^\d+ ms\s*$/);
  await expect(button).toHaveAccessibleName(/^Connection: \d+ ms, Fast$/);
  await expect(line).toHaveAttribute("data-speed", /^([6-9]\d|100|5[6-9])$/);
  // Every strip of digits stops exactly at the digit it stands for.
  const reels = () => button.locator(".reel").evaluateAll((all) => all.map((reel) => {
    const shift = new DOMMatrix(getComputedStyle(reel, "::before").transform).m42;
    return { digit: Number(reel.textContent), shown: Math.round((-shift / reel.getBoundingClientRect().height) * 1000) / 1000 };
  }));
  await expect.poll(async () => (await reels()).length > 0 && (await reels()).every(({ digit, shown }) => digit === shown)).toBe(true);
  // The first number does not push anything.
  expect(await button.boundingBox()).toEqual(place);

  wait = 500;
  await button.click();
  const again = page.getByRole("button", { name: "Test again" });
  await again.click();
  await expect(line).toHaveAttribute("data-ping", "slow", { timeout: 20_000 });
  await expect(button).toHaveAccessibleName(/^Connection: \d+ ms, Slow$/);
  await expect(page.getByText("Highest")).toBeVisible();

  await context.setOffline(true);
  await expect(line).toHaveAttribute("data-ping", "offline");
  await expect(line).toHaveAttribute("data-speed", "0");
  wait = 0;
  await context.setOffline(false);
  await expect(line).toHaveAttribute("data-ping", "fast", { timeout: 15_000 });
});
