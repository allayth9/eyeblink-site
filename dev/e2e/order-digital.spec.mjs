// Eyeblink Digital in the price list and the order window (2 Dec, A «أسئلة بلمسة»; round two the same day): the switch shows the
// video side first and the four digital packages on Digital; a digital package opens the window in its own mode (what the project
// needs, its languages, the idea, a budget range, its references as links and files, no count, no payment, «عند التواصل»), sends the
// answers inside the brief, then its files into the request's conversation, and answers with the digital road; a video package
// afterwards finds the window as it was; the app package asks its own needs. The order, file and conversation APIs and the account
// step are stood in for: nothing is written.
import { test, expect } from "@playwright/test";

// a 1×1 PNG, as a visitor's file
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("the digital side of the price list and its order window", async ({ page }) => {
  const errors = [], sent = [], files = [], thread = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/api/orders", r => { if (r.request().method() !== "POST") return r.continue();
    sent.push(r.request().postDataJSON()); r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ code: "EB-DIG1" }) }); });
  await page.route("**/api/files", r => { const h = r.request().headers(); files.push({ code: h["x-code"], name: decodeURIComponent(h["x-filename"] || ""), type: h["content-type"] });
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, file: { url: "/api/files/a1b2c3d4e5f6-logo.png", name: "logo.png", type: "image/png", size: PNG.length } }) }); });
  await page.route("**/api/thread", r => { if (r.request().method() !== "POST") return r.continue(); thread.push(r.request().postDataJSON());
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }); });
  await page.goto("/pricing", { waitUntil: "load" });
  const shown = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).length, sel);
  await expect(page.locator(".pt-tabs button")).toHaveCount(2);
  expect(await shown('.pkgs .pkg[data-svc="digital"]'), "the video side first").toBe(0);
  await page.click('.pt-tabs [data-tab="digital"]');
  expect(await shown('.pkgs .pkg[data-svc="digital"]')).toBe(4);
  expect(await shown('.pkgs .pkg:not([data-svc="digital"])')).toBe(0);
  // a digital package starts with a meeting, so its button asks for one (Laith, 3 Dec)
  expect(await page.$$eval('.pkgs .pkg[data-svc="digital"] .pick', b => b.map(x => x.textContent.trim()))).toEqual(Array(4).fill("اطلب اجتماعاً"));

  // ① the project
  await page.click('.pkg[data-id="d-site"]');
  await expect(page.locator("#olb")).toBeVisible();
  await expect(page.locator("#order")).toHaveClass(/\bdg\b/);
  await expect(page.locator("#qtyRow")).toBeHidden();
  await expect(page.locator("#addons li")).toHaveCount(6);
  await expect(page.locator("#owLang input"), "three languages, chosen together: Arabic, English, multilingual").toHaveCount(3);
  await page.locator("#addons label").first().click();
  await page.locator("#owLang label").nth(0).click(); await page.locator("#owLang label").nth(1).click();
  // ② the idea: no platforms, the budget ranges; the idea is still the one thing it insists on
  await page.click("#owGo");
  await expect(page.locator("#platforms")).toBeHidden();
  await expect(page.locator("#owBudget input")).toHaveCount(5);
  await page.click("#owGo");
  await expect(page.locator("#owIdea")).toHaveClass(/bad/);
  await page.fill("#f-details", "E2E: a clinic site with bookings");
  await page.locator("#owBudget label").nth(1).click();
  // the references: a link becomes a chip with Enter, a file with the attach button; a file the site cannot take is refused
  await expect(page.locator("#owAtt")).toBeVisible();
  await page.fill("#f-link", "clinic.com"); await page.press("#f-link", "Enter");
  await page.setInputFiles("#owFile", [{ name: "logo.png", mimeType: "image/png", buffer: PNG }, { name: "brand.ai", mimeType: "application/postscript", buffer: Buffer.from("%!PS") }]);
  await expect(page.locator("#owRefs .ow-ref")).toHaveCount(2);
  await expect(page.locator("#owRefErr")).toBeVisible();
  await page.click("#owGo");
  // ③ the review: the four answers, no payment
  for (const k of ["Feat", "Lang", "Bud", "Ref"]) await expect(page.locator("#owR" + k + "Row")).toBeVisible();
  await expect(page.locator("#owRRef")).toContainText("clinic.com");
  await expect(page.locator("#owRRef")).toContainText("logo.png");
  await expect(page.locator("#owRLang"), "both languages").toHaveText("العربية، الإنجليزية");
  await expect(page.locator(".ow-pay")).toBeHidden();
  await page.evaluate(() => { window.EBAcct = Object.assign(window.EBAcct || {}, { require: cb => cb({ user: { email: "e2e@example.com" } }) }); });
  await page.click("#owGo");
  await expect(page.locator("#orderDone")).toBeVisible();
  expect(await page.locator("#oNext li").count(), "the digital road after: received, then its three steps").toBe(4);
  await expect(page.locator("#owUpNote")).toBeHidden();
  expect(sent[0].package).toBe("d-site");
  expect(sent[0].addons.length).toBe(1);
  expect(sent[0].link, "the request's own link: the first web address among the references").toBe("https://clinic.com");
  expect(sent[0].digital, "the answers as fields too, and the idea apart from the brief's lines").toMatchObject({ idea: "E2E: a clinic site with bookings", langs: ["العربية", "الإنجليزية"], budget: "1,000 إلى 3,000$", links: ["https://clinic.com"] });
  expect(sent[0].digital.needs).toEqual(sent[0].addons);
  expect(sent[0].details.split("\n\n").length, "the answers follow the idea in the brief").toBe(2);
  expect(sent[0].details).toContain("https://clinic.com"); expect(sent[0].details).toContain("logo.png"); expect(sent[0].details).toContain("العربية، الإنجليزية");
  expect(files, "the file went up into the request it belongs to").toEqual([{ code: "EB-DIG1", name: "logo.png", type: "image/png" }]);
  expect(thread.length).toBe(1); expect(thread[0].code).toBe("EB-DIG1"); expect(thread[0].files.map(f => f.url)).toEqual(["/api/files/a1b2c3d4e5f6-logo.png"]);

  // a video package afterwards: the window as it was
  await page.click("#owHome");
  await page.click('.pt-tabs [data-tab="video"]');
  await page.locator('.pkgs .pkg:not([data-svc="digital"])').first().click();
  await expect(page.locator("#order")).not.toHaveClass(/\bdg\b/);
  expect((await page.textContent('.pkg[data-id="d-site"] .pick')).trim(), "the digital card asks for a meeting again").toBe("اطلب اجتماعاً");
  await expect(page.locator("#owLang")).toBeHidden();
  await expect(page.locator("#owAtt")).toBeHidden();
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

test("the app package: a store app with its own needs", async ({ page }) => {
  await page.goto("/pricing#d-app", { waitUntil: "load" });
  await expect(page.locator("#order")).toHaveClass(/\bdg\b/);
  const needs = await page.locator("#addons li span").allTextContents();
  expect(needs.length).toBe(6);
  expect(needs.join(" "), "an app is not asked about a web app that installs").not.toMatch(/ويب|web app/i);
  await expect(page.locator('.pkg[data-id="d-app"]')).toContainText("App Store");
});
