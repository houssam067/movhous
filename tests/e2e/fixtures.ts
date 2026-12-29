import { test as base, expect, type Page } from "@playwright/test";
import { stubNetwork } from "./network";

/** Every test runs offline and fails on page errors, console errors or unexpected outside requests. */
export const test = base.extend<{ allowErrors: RegExp[]; guard: void }>({
  allowErrors: [[], { option: true }],
  guard: [
    async ({ page, allowErrors }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      page.on("console", (message) => message.type() === "error" && problems.push(`console: ${message.text()} ${message.location().url}`));
      const outside = await stubNetwork(page);
      // Next.js sends the content in a hidden block and then moves it into place. A test that looks too early sees it there, or twice.
      const goto = page.goto.bind(page);
      page.goto = async (...args) => {
        const response = await goto(...args);
        await expect(page.locator('body > div[hidden][id^="S:"] :is(h1, article, video)')).toHaveCount(0);
        return response;
      };
      await use();
      expect(problems.filter((p) => !allowErrors.some((r) => r.test(p)))).toEqual([]);
      expect(outside).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
/** The filters are in the page on wide screens and in a sheet on phones. `work` gets the field that can be reached. */
async function inFilters<T>(page: Page, work: () => Promise<T>): Promise<T> {
  await page.waitForLoadState("networkidle");
  const trigger = page.getByRole("button", { name: /^Filters/ });
  const phone = await trigger.isVisible();
  if (phone) await trigger.click();
  const result = await work();
  if (phone) {
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.sheet")).toHaveCount(0);
  }
  return result;
}
const filterField = (page: Page, label: string) => page.getByRole("combobox", { name: label, exact: true }).filter({ visible: true });
export const setFilter = (page: Page, label: string, choice: string | { label: string }) => inFilters(page, () => filterField(page, label).selectOption(choice));
export const expectFilter = (page: Page, label: string, value: string) => inFilters(page, () => expect(filterField(page, label)).toHaveValue(value));
export const resetFilters = (page: Page) => inFilters(page, () => page.getByRole("link", { name: "Reset filters" }).filter({ visible: true }).first().click());

export const FIXTURE = "http://localhost:4010";
