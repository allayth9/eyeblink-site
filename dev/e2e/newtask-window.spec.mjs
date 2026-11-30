// The workspace's new-task window (30 Nov, phase 3) in a real browser, as a client with a package: a program's episodes as one batch
// numbered by itself on the program's own days, one of them changed, one taken out and back and out again, a poster added with
// them, everything sent in one request; then what reached the server (titles, dates, the package's units). Every button's words
// sit in its middle (measured from the face's own ink). The pricing page's order window is order-window.spec.mjs.
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const CAROL = "nt-carol@example.test", DAYS = [0, 3];   // the program is published on Sundays and Wednesdays
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

test("new-task window: a program's batch, changed, with a poster, in one sending", async ({ browser, request }) => {
  test.setTimeout(120_000);
  const studio = { authorization: "Bearer " + ADMIN_PASSWORD }, ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const ok = async (r, what) => { expect(r.status(), what + " → " + r.status()).toBe(200); return r.json(); };
  await ok(await ctx.request.post("/api/account", { data: { action: "register", name: "Carol", email: CAROL, password: "e2e-pass-123456" } }), "register");
  await ok(await request.post("/api/access", { headers: studio, data: { action: "setRole", email: CAROL, role: "client" } }), "make client");
  await ok(await request.post("/api/work", { headers: studio, data: { action: "clientTerms", email: CAROL, terms: { mode: "package", price: 500, cur: "$",
    units: [{ id: "ep", name: "Episode", inc: 8, price: 60 }, { id: "post", name: "Poster", inc: 2, price: 30 }] } } }), "the package");
  const P = (await ok(await request.post("/api/work", { headers: studio, data: { action: "project", client_email: CAROL, name: "Weekly show", type: "program", cadence: { days: ["sun", "wed"] }, in_pkg: true } }), "a program")).id;

  const page = await ctx.newPage(), errs = []; page.on("pageerror", e => errs.push(e.message));
  await page.goto("/workspace#w");
  await page.waitForFunction(() => { const v = document.querySelector(".wview"); return v && v.children.length && !v.querySelector(":scope>.wskel"); });
  await page.locator(".nav .bar>.btn.ws-new").click();
  const W = page.locator("#ntw"); await expect(W.locator(".ow-step h3")).toBeVisible();
  // ① the program is the only project, Episode the first unit; four of them
  await expect(W.locator('input[name="ntu"]:checked')).toHaveValue("ep");
  for (let i = 0; i < 3; i++) await W.locator('[data-q="1"]').click();
  await expect(W.locator(".ow-qty output")).toHaveText("4");
  await expect(W.locator(".nt-hint")).toContainText("Weekly show");
  // ② a batch needs its name; numbered from 2; the first date on the wheel, then the program's days
  await W.locator("[data-next]").click(); await expect(W.locator("[data-f=title]")).toBeVisible();
  await W.locator("[data-next]").click(); await expect(W.locator(".ow-fld.bad")).toBeVisible();
  await W.locator("[data-f=title]").fill("Episode"); await W.locator('[data-from="1"]').click();
  await expect(W.locator(".nt-bh")).toHaveText("Episode 2 – Episode 5");
  await W.locator(".ow-date .dw").click(); await page.locator(".dw-ov.on .dw-ok").click();
  await expect(W.locator('.nt-ev [data-every="p"][aria-checked="true"]')).toBeVisible();
  // ③ one row for the batch; opened: one task changed, one out, back, and out again
  await W.locator("[data-next]").click(); await expect(W.locator(".nt-t.nt-g")).toHaveCount(1);
  await W.locator('[data-open="0"]').click(); await expect(W.locator(".nt-t.nt-c")).toHaveCount(4);
  await W.locator('[data-edit="0:1"]').click(); await W.locator("[data-f=et]").fill("Episode 3: the guest"); await W.locator("[data-next]").click();
  await expect(W.locator(".nt-t.nt-c").nth(1)).toContainText("Episode 3: the guest");
  await W.locator('[data-rmt="0:3"]').click(); await expect(W.locator(".nt-t.nt-c")).toHaveCount(3);
  await W.locator("[data-undo]").click(); await expect(W.locator(".nt-t.nt-c")).toHaveCount(4);
  await W.locator('[data-rmt="0:3"]').click(); await expect(W.locator(".nt-t.nt-c")).toHaveCount(3);
  await W.locator("[data-next]").click();
  // another task with them: a poster
  await W.locator("[data-add]").click(); await W.locator('.ow-ads label:has(input[value="post"])').click();
  await W.locator("[data-next]").click(); await W.locator("[data-f=title]").fill("Season poster"); await W.locator("[data-next]").click();
  await expect(W.locator(".nt-t")).toHaveCount(2); await expect(W.locator(".nt-send .lbl")).toHaveText("أرسل 4 مهام");
  // every button's words in its middle
  const ink = await page.evaluate(() => { const cv = document.createElement("canvas").getContext("2d"), out = [];
    for (const b of document.querySelectorAll("#ntw .nt-send,#ntw .ow-bk")) { const l = b.querySelector(".lbl:not([hidden])"); if (!l || !b.offsetHeight) continue; const cs = getComputedStyle(l), t = l.textContent.trim();
      cv.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; const m = cv.measureText(t), mk = document.createElement("i"); mk.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      l.insertBefore(mk, l.firstChild); const R = b.getBoundingClientRect(), base = mk.getBoundingClientRect().bottom; mk.remove();
      out.push([t, ((base - m.actualBoundingBoxAscent - R.top) - (R.bottom - base - m.actualBoundingBoxDescent)) / 2, R.height]); }
    return out; });
  expect(ink.length).toBe(2);
  for (const [t, off, h] of ink) { expect(Math.abs(off), "«" + t + "» sits " + off.toFixed(2) + "px off its button's middle").toBeLessThanOrEqual(.6); expect(h).toBe(50); }
  // sent: the road, and what the server has
  await W.locator("[data-send]").click(); await expect(W.locator(".ow-done h3")).toHaveText("وصلت مهامك");
  const pj = await ok(await ctx.request.get("/api/work?project=" + P), "the project");
  const by = Object.fromEntries(pj.tasks.map(t => [t.title, t]));
  expect(Object.keys(by).sort()).toEqual(["Episode 2", "Episode 3: the guest", "Episode 4", "Season poster"]);
  const want = [new Date()]; while (want.length < 3) { const d = new Date(want[want.length - 1]); do d.setDate(d.getDate() + 1); while (!DAYS.includes(d.getDay())); want.push(d); }
  expect([by["Episode 2"].requested_date, by["Episode 3: the guest"].requested_date, by["Episode 4"].requested_date]).toEqual(want.map(ymd));
  expect(by["Season poster"].requested_date || null).toBe(null);
  const dash = await ok(await ctx.request.get("/api/work?view=dash"), "the home");
  expect(dash.agreement.used).toMatchObject({ ep: 3, post: 1 });
  await W.locator("[data-ntx]").first().click(); await expect(W).toBeHidden();
  expect(errs, "page errors").toEqual([]);
  await ctx.close();
});
