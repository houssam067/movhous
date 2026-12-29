import { expect, FIXTURE, test } from "./fixtures";

// These tests make the stand-in TMDB fail for addresses no other test uses, one at a time.
test.describe.configure({ mode: "serial" });
test.beforeEach(({ isMobile }) => test.skip(isMobile, "one project is enough: the behaviour is on the server"));
test.afterEach(({ request }) => request.post(`${FIXTURE}/__fail`, { data: {} }).then(() => {}));

const fail = (request: import("@playwright/test").APIRequestContext, path: string, status: number) => request.post(`${FIXTURE}/__fail`, { data: { path, status } });

test("an outage shows a message, and retry works once TMDB is back", async ({ page, request }) => {
  const id = 200 + (Date.now() % 90);
  await fail(request, `^/tv/${id}\\?`, 500);
  await page.goto(`/en/tv/${id}`);
  await expect(page.getByRole("heading", { name: "This page did not load" })).toBeVisible();
  await request.post(`${FIXTURE}/__fail`, { data: {} });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(String(id)) })).toBeVisible();
});

test("a rejected credential explains the fix without revealing it", async ({ page, request }) => {
  await fail(request, `^/person/9001\\?.*ar-SA`, 401);
  await page.goto("/ar/person/9001");
  await expect(page.getByRole("heading", { name: "رفض TMDB بيانات الاعتماد" })).toBeVisible();
  expect(await page.content()).not.toContain("fixture-token");
});
