// Eyeblink Digital in the price list and the order window (2 Dec, A «أسئلة بلمسة»): the switch shows the video side first and the
// four digital packages on Digital; a digital package opens the window in its own mode (what the project needs, its languages, the
// idea, a budget range, no count, no payment, «عند التواصل»), sends the answers inside the brief, and answers with the digital road;
// a video package afterwards finds the window as it was. The order API and the account step are stood in for: nothing is written.
import { test, expect } from "@playwright/test";

test("the digital side of the price list and its order window", async ({ page }) => {
  const errors = [], sent = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/orders", r => { if (r.request().method() !== "POST") return r.continue();
    sent.push(r.request().postDataJSON()); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ code: "EB-DIG1" }) }); });
  await page.goto("/pricing", { waitUntil: "load" });
  const shown = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).length, sel);
  await expect(page.locator(".pt-tabs button")).toHaveCount(2);
  expect(await shown('.pkgs .pkg[data-svc="digital"]'), "the video side first").toBe(0);
  await page.click('.pt-tabs [data-tab="digital"]');
  expect(await shown('.pkgs .pkg[data-svc="digital"]')).toBe(4);
  expect(await shown('.pkgs .pkg:not([data-svc="digital"])')).toBe(0);

  // ① the project
  await page.click('.pkg[data-id="d-site"]');
  await expect(page.locator("#olb")).toBeVisible();
  await expect(page.locator("#order")).toHaveClass(/\bdg\b/);
  await expect(page.locator("#qtyRow")).toBeHidden();
  await expect(page.locator("#addons li")).toHaveCount(6);
  await expect(page.locator("#owLang input")).toHaveCount(3);
  await page.locator("#addons label").first().click();
  await page.locator("#owLang label").nth(2).click();
  // ② the idea: no platforms, the budget ranges; the idea is still the one thing it insists on
  await page.click("#owGo");
  await expect(page.locator("#platforms")).toBeHidden();
  await expect(page.locator("#owBudget input")).toHaveCount(5);
  await page.click("#owGo");
  await expect(page.locator("#owIdea")).toHaveClass(/bad/);
  await page.fill("#f-details", "E2E: a clinic site with bookings");
  await page.locator("#owBudget label").nth(1).click();
  await page.click("#owGo");
  // ③ the review: the three answers, no payment
  for (const k of ["Feat", "Lang", "Bud"]) await expect(page.locator("#owR" + k + "Row")).toBeVisible();
  await expect(page.locator(".ow-pay")).toBeHidden();
  await page.evaluate(() => { window.EBAcct = Object.assign(window.EBAcct || {}, { require: cb => cb({ user: { email: "e2e@example.com" } }) }); });
  await page.click("#owGo");
  await expect(page.locator("#orderDone")).toBeVisible();
  expect(await page.locator("#oNext li").count(), "the digital road after: received, then its three steps").toBe(4);
  expect(sent[0].package).toBe("d-site");
  expect(sent[0].addons.length).toBe(1);
  expect(sent[0].details.split("\n\n").length, "the answers follow the idea in the brief").toBe(2);

  // a video package afterwards: the window as it was
  await page.click("#owHome");
  await page.click('.pt-tabs [data-tab="video"]');
  await page.locator('.pkgs .pkg:not([data-svc="digital"])').first().click();
  await expect(page.locator("#order")).not.toHaveClass(/\bdg\b/);
  await expect(page.locator("#owLang")).toBeHidden();
  expect(errors, "no script errors").toEqual([]);
});

test("a digital package's own link first, then a video package: the window speaks video again", async ({ page, context }) => {
  // the words the digital mode replaces, on a video package's window
  const words = p => p.evaluate(() => [document.querySelector("#owEb0"), document.querySelector('[data-step="1"] h3'), document.querySelector('#olb [data-ot="details"]'),
    document.querySelector('#olb [data-ot="link"]'), ...document.querySelectorAll("#olb .ow-totk")].map(e => e.textContent.trim())
    .concat([document.querySelector("#f-details").placeholder, document.querySelector("#f-link").placeholder]));
  await page.goto("/pricing#reel", { waitUntil: "load" });
  await expect(page.locator("#olb")).toBeVisible();
  const video = await words(page);
  // a fresh visit straight to a digital package, whose window is the first thing drawn in its digital mode
  const p2 = await context.newPage();
  await p2.goto("/pricing#d-site", { waitUntil: "load" });
  await expect(p2.locator("#order")).toHaveClass(/\bdg\b/);
  expect(await words(p2), "the digital words differ").not.toEqual(video);
  await p2.click("#olbClose");
  await p2.click('.pt-tabs [data-tab="video"]');
  await p2.locator('.pkg[data-id="reel"]').click();
  await expect(p2.locator("#order")).not.toHaveClass(/\bdg\b/);
  expect(await words(p2)).toEqual(video);
});
