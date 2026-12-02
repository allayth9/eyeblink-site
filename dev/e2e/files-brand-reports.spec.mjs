// The workspace's last three screens (1 Dec), the calm page's way, in a real browser as a client: a project's files (nothing yet: the
// one panel open; a wrong link refused, a right one a row with its host; an uploaded picture a row with its kind, its size and its own
// picture; the kinds as words; the two-tap delete), the brand library (empty: no logo yet and what is missing; a colour in the card and
// in its row; a transparent PNG sorted as the clear logo by itself and shown on the card, on light and dark), and the reports (none: one
// calm panel; one sent: the latest in the panel, with Latin digits, opening in its window and closing with Escape); then the account
// menu and the notifications panel (1 Dec).
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const DANA = "l3-dana@example.test";
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

test("files, brand library and reports: rows, one panel, one metal button", async ({ browser, request }) => {
  test.setTimeout(120_000);
  const studio = { authorization: "Bearer " + ADMIN_PASSWORD }, ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const ok = async (r, what) => { expect(r.status(), what + " → " + r.status()).toBe(200); return r.json(); };
  await ok(await ctx.request.post("/api/account", { data: { action: "register", name: "Dana", email: DANA, password: "e2e-pass-123456" } }), "register");
  await ok(await request.post("/api/access", { headers: studio, data: { action: "setRole", email: DANA, role: "client" } }), "make client");
  const P = (await ok(await request.post("/api/work", { headers: studio, data: { action: "project", client_email: DANA, name: "Clinic reels", type: "monthly" } }), "a project")).id;
  const page = await ctx.newPage(), errs = []; page.on("pageerror", e => errs.push(e.message));
  // each screen is waited for by something only it draws
  const go = async (h, mark) => { await page.goto("/workspace#" + h); await expect(page.locator(mark).first()).toBeVisible(); };
  const picture = alpha => page.evaluate(alpha => { const c = document.createElement("canvas"); c.width = 160; c.height = 90; const g = c.getContext("2d");
    if (!alpha) { g.fillStyle = "#EEF2F6"; g.fillRect(0, 0, 160, 90); } g.fillStyle = "#1638C4"; g.beginPath(); g.arc(45, 45, 28, 0, 7); g.fill(); return c.toDataURL("image/png").split(",")[1]; }, alpha);

  // ---- a project's files: nothing yet → the one panel open, a sentence, no metal button
  await go("w/p/" + P + "/files", ".xf");
  await expect(page.locator(".xf-addp")).toBeVisible(); await expect(page.locator("[data-addf]")).toHaveCount(0);
  // the current place (1 Dec): the site's drop sits on «projects», with no metal that turns
  await expect.poll(() => page.evaluate(() => { const d = document.querySelector(".nav-drop.ws"), a = document.querySelector('.wnav>.wnav-in>a[data-s="projects"]');
    if (!d || !a || d.querySelector(".rim")) return "missing"; const R = d.getBoundingClientRect(), A = a.getBoundingClientRect();
    return Math.abs((R.left + R.width / 2) - (A.left + A.width / 2)) < 3 && +getComputedStyle(d).opacity > .9 ? "on projects" : "off"; })).toBe("on projects");
  await expect(page.locator('.xf-chip[aria-checked="true"]')).toHaveText("مواد خام");
  // a link, as a document: without https:// it is refused with a sentence; with it, a row with its host, opening in a new tab
  await page.locator('.xf-chip[data-ac="document"]').click(); await expect(page.locator('.xf-chip[data-ac="document"]')).toHaveAttribute("aria-checked", "true");
  await page.fill(".xf-link [name=url]", "drive.google.com/x"); await page.locator(".xf-link [type=submit]").click();
  await expect(page.locator(".xf-link .msg")).not.toBeEmpty();
  await page.fill(".xf-link [name=url]", "https://drive.google.com/drive/folders/e2e"); await page.fill(".xf-link [name=title]", "Shoot plan");
  await page.locator(".xf-link [type=submit]").click();
  const link = page.locator(".xf-row", { hasText: "Shoot plan" }); await expect(link).toHaveCount(1);
  await expect(link).toContainText("Google Drive"); await expect(link).toContainText("مستندات");
  await expect(link.locator("a.xf-go")).toHaveAttribute("target", "_blank");
  // with a file there, the panel waits behind the one metal button
  await expect(page.locator(".xf-addp")).toBeHidden(); await page.locator("[data-addf]").click(); await expect(page.locator(".xf-addp")).toBeVisible();
  // an uploaded picture, as a reference: its row says its kind and its size, shows its own picture, and its pill downloads it
  await page.locator('.xf-chip[data-ac="reference"]').click();
  await page.setInputFiles(".xf-drop input[type=file]", { name: "mood.png", mimeType: "image/png", buffer: Buffer.from(await picture(false), "base64") });
  const up = page.locator(".xf-list .xf-row", { hasText: "mood.png" }); await expect(up).toHaveCount(1, { timeout: 20_000 });
  await expect(up).toContainText("مراجع"); await expect(up).toContainText(/\dKB/);
  await expect.poll(() => up.locator(".xf-ic.img img").evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  await expect(up.locator("a.xf-go")).toHaveAttribute("href", /\?dl=1$/);
  // the kinds as words: a kind shows its own files
  await page.locator('.xf-filt [data-c="reference"]').click(); await expect(page.locator(".xf-list .xf-row")).toHaveCount(1);
  await page.locator('.xf-filt [data-c="all"]').click(); await expect(page.locator(".xf-list .xf-row")).toHaveCount(2);
  // the two-tap delete
  const x = link.locator("[data-delf]"); await x.click(); await expect(x).toHaveText("متأكد؟"); await x.click();
  await expect(page.locator(".xf-row", { hasText: "Shoot plan" })).toHaveCount(0); await expect(page.locator(".xf-list .xf-row")).toHaveCount(1);

  // ---- the brand library: empty → no logo yet, and what is missing
  await go("w/brand", ".xb-card");
  // once the page has risen in, nothing holds it: a held animation would stop its glass blurring (1 Dec)
  await page.waitForTimeout(700); expect(await page.evaluate(() => document.querySelector(".wview > .x").getAnimations().filter(a => a.playState === "finished").length)).toBe(0);
  await expect(page.locator(".xb-nol")).toBeVisible(); await expect(page.locator(".xb-miss")).toContainText("الشعار الشفاف");
  await expect(page.locator(".x-fold[data-fk]")).toHaveCount(4);
  // a colour: in the card and in its own row
  await page.locator('.x-fold[data-fk="colors"]').click();
  await page.fill(".xb-addc:not(.xb-addf) [name=hex]", "#2E62FF"); await page.fill(".xb-addc:not(.xb-addf) [name=name]", "Clinic blue");
  await page.locator(".xb-addc:not(.xb-addf) [type=submit]").click();
  await expect(page.locator(".xb-sw b", { hasText: "#2E62FF" })).toHaveCount(1); await expect(page.locator(".xb-hx", { hasText: "#2E62FF" })).toHaveCount(1);
  // a transparent PNG: the clear logo by itself, on the card; nothing is missing any more; on light and on dark
  await page.setInputFiles('input[data-for="logo"]', { name: "clinic-logo.png", mimeType: "image/png", buffer: Buffer.from(await picture(true), "base64") });
  await expect.poll(async () => (await (await ctx.request.get("/api/work?view=brand")).json()).brand.assets.map(a => a.kind).join(), { timeout: 20_000 }).toBe("logo_clear");
  await expect(page.locator(".xb-logo img")).toHaveCount(1); await expect(page.locator(".xb-miss")).toHaveCount(0);
  await expect(page.locator('.x-fold[data-fk="colors"]')).toHaveAttribute("aria-expanded", "true");   // what was open stays open
  await page.locator('[data-bgt="d"]').click(); await expect(page.locator(".xb-logo.dk")).toHaveCount(1);

  // ---- the reports: none → one calm panel; one sent → the latest in the panel, opening in its window
  await go("w/reports", ".x .x-sum");
  await expect(page.locator(".xr-hero")).toHaveCount(0);
  const RID = (await ok(await request.post("/api/work", { headers: studio, data: { action: "reportBuild", email: DANA, from: day(-30), to: day(0) } }), "a report")).id;
  await ok(await request.post("/api/work", { headers: studio, data: { action: "reportSend", id: RID } }), "sent");
  await expect.poll(async () => (await (await ctx.request.get("/api/work?view=reports")).json()).reports.length, { message: "the sent report reaches the client" }).toBe(1);
  await page.reload(); await expect(page.locator(".xr-hero")).toBeVisible();
  expect(await page.locator(".xr-per").evaluate(e => getComputedStyle(e).fontFamily)).toMatch(/EB Digits/);
  await page.locator(".xr-go").click(); await expect(page.locator(".inv-modal iframe")).toHaveCount(1);
  await expect(page.locator(".inv-modal .x")).toBeFocused();   // the window hands the focus to its ×, then Escape is its own
  await page.keyboard.press("Escape"); await expect(page.locator(".inv-modal")).toHaveCount(0);

  // the account menu (1 Dec): it lives on <body> (inside the glass bar its glass could not blur the page), holds the workspace's own
  // items (nothing its bar already has), and Escape closes it
  await page.locator(".nav .bar .acct-link").click();
  const menu = page.locator("body > .hmenu"); await expect(menu).toBeVisible();
  await expect(menu.locator("[role=menuitem]:visible")).toHaveText(["الإعدادات", "الموقع الرئيسي", "حسابي", "تسجيل الخروج", "حذف الحساب"]);
  // a click or a tap lights no row (2 Dec: on a phone the first one looked already chosen); the menu itself holds the focus
  await page.waitForTimeout(450);
  expect(await menu.evaluate(m => ({ row: !!m.querySelector("[role=menuitem]:focus"), lit: (m.querySelector(".hm-hl") || {}).style.opacity === "1", inside: m.contains(document.activeElement) })))
    .toEqual({ row: false, lit: false, inside: true });
  await page.keyboard.press("Escape"); await expect(page.locator(".hmenu")).toHaveCount(0);
  // the keys take the first row
  await page.locator(".nav .bar .acct-link").focus(); await page.keyboard.press("Enter");
  await expect(menu.locator("[role=menuitem]").first()).toBeFocused();
  await page.keyboard.press("Escape"); await expect(page.locator(".hmenu")).toHaveCount(0);
  // «back» closes it and stays on the page (back.js knows an open menu by its «show»)
  // (its step for this opening: a step left from an earlier one would let «back» run before it)
  const s0 = await page.evaluate(() => history.state && history.state.ebov);
  await page.locator(".nav .bar .acct-link").click(); await expect(menu).toBeVisible();
  await expect.poll(() => page.evaluate(s0 => !!(history.state && history.state.ebov) && history.state.ebov !== s0, s0), { message: "back.js took its step" }).toBe(true);
  const here = page.url(); await page.evaluate(() => history.back());
  await expect(page.locator(".hmenu")).toHaveCount(0); expect(page.url()).toBe(here);
  // the notifications panel (1 Dec), the account menu's way: on <body>, its rows in words (no raw kind such as «periodReport»), and
  // Escape closes it on the bell
  const bell = page.locator(".nav .bar .hbell:not(.ws-help)"); await bell.click();
  const panel = page.locator("body > .hpanel"); await expect(panel.locator(".hp-i").first()).toBeVisible();
  const words = await panel.locator(".hp-i .t").allTextContents();
  expect(words.filter(t => /%|^[a-z][A-Za-z]+$/.test(t.trim())), "every row in words: " + words.join(" | ")).toEqual([]);
  await page.keyboard.press("Escape"); await expect(page.locator(".hpanel")).toHaveCount(0); await expect(bell).toBeFocused();
  // the app (1 Dec): on a client's second day the workspace offers it once with a small glass bar; × sends it away for good
  await page.evaluate(() => { localStorage.removeItem("eb-app-x"); localStorage.setItem("eb-app-d", JSON.stringify({ last: "2000-01-01", n: 1 })); });
  await page.reload(); await expect(page.locator("body > .inst-pill")).toBeVisible({ timeout: 8000 });
  await page.locator(".inst-pill .x").click(); await expect(page.locator(".inst-pill")).toHaveCount(0);
  await page.reload(); await page.waitForTimeout(3500); await expect(page.locator(".inst-pill")).toHaveCount(0);

  expect(errs, "no page errors").toEqual([]);
  await ctx.close();
});
