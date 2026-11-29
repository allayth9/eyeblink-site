// The order window: three shots (what, the idea, review). The idea is the only thing it insists on, the review repeats the brief,
// «back» returns one shot, and after sending the window itself answers with the request number and the road ahead.
import { test, expect } from "@playwright/test";

test("order window: three shots, then the confirmation", async ({ page }) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  // the order API is stood in for, so the test writes nothing and needs no account
  await page.route("**/api/orders", r => r.request().method() === "POST"
    ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ code: "EB-TEST1" }) }) : r.continue());
  await page.goto("/pricing", { waitUntil: "load" });
  await page.locator('[data-list="packages"] .pkg').first().click();
  await expect(page.locator("#olb")).toBeVisible();
  await expect(page.locator("#owProg")).toHaveAttribute("aria-label", /1/);
  await expect(page.locator("#total")).not.toHaveText("—");

  // shot 2: an empty idea stops «next» and says why
  await page.click("#owGo");
  await expect(page.locator("#f-details")).toBeVisible();
  await page.click("#owGo");
  await expect(page.locator("#owIdea")).toHaveClass(/bad/);
  await expect(page.locator("#owProg")).toHaveAttribute("aria-label", /2/);
  await page.fill("#f-details", "E2E: a short reel for a product launch");
  await page.click("#owGo");

  // shot 3: the review repeats the brief, and «back» returns to the idea
  await expect(page.locator("#owRIdea")).toHaveText(/E2E/);
  await page.click("#owBack");
  await expect(page.locator("#f-details")).toBeVisible();
  await page.click("#owGo");
  await expect(page.locator("#owGoSend")).toBeVisible();

  // send: the window answers in place, and the next request starts clean
  await page.evaluate(() => { window.EBAcct = Object.assign(window.EBAcct || {}, { require: cb => cb({ user: { email: "e2e@example.com" } }) }); });
  await page.click("#owGo");
  await expect(page.locator("#orderDone")).toBeVisible();
  await expect(page.locator("#owCode b")).toHaveText("EB-TEST1");
  await expect(page.locator("#owTrack")).toHaveAttribute("href", "account#EB-TEST1");
  await expect(page.locator("#f-details")).toHaveValue("");
  expect(errors, "no script errors").toEqual([]);
});
