import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme);
/** The choice is a line in the profile menu, and in the side menu on phones. */
async function openMenu(page: Page, isMobile: boolean) {
  await page.getByRole("button", { name: isMobile ? "Open menu" : "Your space" }).click();
}

test("dark comes first, light is remembered and there before any script", async ({ page, isMobile, request, context }) => {
  await page.goto("/en/about");
  await page.waitForLoadState("networkidle");
  expect(await theme(page)).toBe("dark");
  await expect(page.locator("header [data-mode]").filter({ visible: true })).toHaveCount(0);
  await openMenu(page, isMobile);
  const choice = page.locator("[data-mode]").filter({ visible: true });
  await expect(choice).toHaveText("Light mode");
  await expect(choice.locator("svg")).toHaveCount(0);
  await choice.click();
  await expect(choice).toHaveText("Dark mode");
  await expect.poll(() => theme(page)).toBe("light");
  const cookie = (await context.cookies()).find((c) => c.name === "rideau_theme")!;
  expect(cookie.value).toBe("light");
  const html = await (await request.get("/en/about", { headers: { cookie: "rideau_theme=light" } })).text();
  expect(html).toMatch(/<html[^>]*data-theme="light"/);
  await page.goto("/ar/about");
  expect(await theme(page)).toBe("light");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: isMobile ? "فتح القائمة" : "مساحتك" }).click();
  await choice.click();
  await expect(choice).toHaveText("الوضع الفاتح");
  expect(await theme(page)).toBe("dark");
});

test("the whole page changes in the same moment, and nothing fades behind", async ({ page, isMobile }) => {
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  // The connection signal takes its colour from its first reading, which must not count as a late change.
  await page.locator("header svg[data-ping='fast']").first().waitFor({ state: "attached" });
  await openMenu(page, isMobile);
  await page.waitForTimeout(600);
  const run = await page.evaluate(async () => {
    const button = () => [...document.querySelectorAll<HTMLButtonElement>("[data-mode]")].find((b) => b.offsetWidth)!;
    const colours = () => new Map([...document.querySelectorAll("body *")].map((el) => { const s = getComputedStyle(el); return [el, s.color + s.backgroundColor + s.borderTopColor]; }));
    const fades: string[] = [];
    document.addEventListener("transitionrun", (event) => { if (/color/.test(event.propertyName)) fades.push(event.propertyName); });
    const seen: { theme?: string; label: string | null; late: string[] }[] = [];
    for (let i = 0; i < 3; i++) {
      button().click();
      const theme = document.documentElement.dataset.theme;
      await new Promise(requestAnimationFrame);
      const first = colours();
      await new Promise((done) => setTimeout(done, 400));
      const later = colours();
      seen.push({ theme, label: button().textContent, late: [...first].filter(([el, colour]) => later.has(el) && later.get(el) !== colour).map(([el]) => el.outerHTML.slice(0, 160)) });
    }
    return { seen, fades, left: document.documentElement.hasAttribute("data-switching") };
  });
  expect(run).toEqual({
    seen: [
      { theme: "light", label: "Dark mode", late: [] },
      { theme: "dark", label: "Light mode", late: [] },
      { theme: "light", label: "Dark mode", late: [] },
    ],
    fades: [],
    left: false,
  });
});
