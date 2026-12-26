// A message that waits (for the studio's yes in Today, or for its hour) goes only while its reason stands (26 Dec: an invoice was paid and
// its last follow-up still waited for approval). Paid: gone, and it cannot be sent. Part paid: asked again with what is left. The payment
// taken back: asked again. A scheduled reminder of a paid invoice is dropped too. The money that came in counts in Today's month
// (advances too, refunds not), and a delivered item inside a payment is closed until «تعديل».
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const EM = `late.${Date.now()}@example.test`, day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

test("a follow-up leaves with its reason", async ({ browser }) => {
  test.setTimeout(90_000);
  const client = await browser.newContext(), studio = await browser.newContext({ extraHTTPHeaders: { authorization: "Bearer " + ADMIN_PASSWORD } });
  const post = async (data, want = 200) => { const r = await studio.request.post("/api/work", { data }), j = await r.json(); expect(r.status(), data.action + " " + JSON.stringify(j)).toBe(want); return j; };
  const get = async v => (await studio.request.get("/api/work?admin=1" + (v ? "&view=" + v : ""))).json(), mine = L => L.filter(p => p.recipient === EM);
  expect((await client.request.post("/api/account", { data: { action: "register", name: "Late", email: EM, password: "e2e-pass-123456" } })).status()).toBe(200);
  expect((await studio.request.post("/api/access", { data: { action: "setRole", email: EM, role: "client" } })).status()).toBe(200);
  const I = await post({ action: "invoice", client_email: EM, items: [{ desc: "Reels", qty: 1, unit: 550 }], issue_date: day(-40), due_date: day(-30), send: true });
  const bank = { method: "تحويل بنكي", date: day(0) }, ask = async () => { await post({ action: "rulesRun" }); return mine((await get()).pending); };

  let P = await ask(); expect(P.map(p => p.kind)).toEqual(["invoiceFollow"]); expect(P[0].sub).toContain("550");
  // part of it arrives: the message that says 550 is not sent; the next run asks with what is left
  const first = P[0].id; await post({ action: "invoicePay", id: I.id, amount: 200, ...bank });
  await post({ action: "pendingSend", id: first }, 404);
  P = await ask(); expect(P.length).toBe(1); expect(P[0].sub).toContain("350");
  // a reminder scheduled for later, then the rest arrives: neither waits any more, in Today or in the notifications
  await post({ action: "invoiceRemind", id: I.id, notify: { ch: { email: true }, at: new Date(Date.now() + 864e5).toISOString() } });
  expect(mine((await get("notify")).scheduled).length).toBe(1);
  await post({ action: "invoicePay", id: I.id, amount: 350, ...bank });
  expect(mine((await get()).pending)).toEqual([]); const N = await get("notify"); expect(mine(N.pending)).toEqual([]); expect(mine(N.scheduled)).toEqual([]);
  expect(await ask()).toEqual([]);

  // Today, on the panel: what came in this month counts the client's payments
  const panel = await (await browser.newContext()).newPage(); await panel.goto("/admin/today");
  await panel.locator('input[type="password"]:visible').fill(ADMIN_PASSWORD); await panel.keyboard.press("Enter");
  const tile = async () => { await expect(panel.locator(".td2-kpis .td2-big").first()).toHaveText(/\d/); return +(await panel.locator(".td2-kpis .td2-big").first().textContent()).replace(/[^\d.]/g, ""); };
  await expect.poll(tile, { timeout: 15_000 }).toBeGreaterThanOrEqual(550); await expect(panel.locator(".pnd-r", { hasText: I.no })).toHaveCount(0);
  // an advance counts when it comes, not again when an invoice uses it; what is refunded does not count
  const had = await tile(); await post({ action: "creditAdd", email: EM, amount: 40, method: "تحويل بنكي", date: day(0) });
  await post({ action: "invoice", client_email: EM, items: [{ desc: "Poster", qty: 1, unit: 40 }], credit: 40 });
  const R = await post({ action: "invoice", client_email: EM, items: [{ desc: "Teaser", qty: 1, unit: 100 }], received: bank }); await post({ action: "invoiceStatus", id: R.id, status: "refunded", amount: 30 });
  // while the clients' invoices are still on their way the tile says «—», not the requests' part of the sum
  let go; const held = new Promise(r => { go = r; }), slow = /view=billing/; await panel.route(slow, async r => { await held; await r.continue(); });
  const seen = panel.waitForResponse(/\/api\/orders/); await panel.reload(); await seen; await panel.waitForTimeout(300); await expect(panel.locator(".td2-kpis .td2-big").first()).toHaveText("—");
  go(); await expect.poll(tile, { timeout: 15_000 }).toBe(had + 40 + 70); await panel.unroute(slow);

  // the payment was written down by mistake: the invoice is owed again, and asked about again
  await post({ action: "invoiceUnpay", id: I.id, index: 1 }); P = await ask(); expect(P.map(p => p.sub.includes("350"))).toEqual([true]);
  await post({ action: "pendingSkip", id: P[0].id }); expect(await ask(), "skipped is skipped").toEqual([]);

  // an item inside a payment, once delivered, is closed: only «تعديل» opens its states again
  const X = await post({ action: "invoice", client_email: EM, items: [{ desc: "Package", qty: 1, unit: 90 }], links: { extra: [{ name: "شعار", n: 1 }] } });
  await panel.goto("/admin/billing"); await panel.locator(".orow", { hasText: X.no }).click(); const item = panel.locator(".bxs"), pick = t => item.locator("label", { hasText: t }).click();
  await expect(item.locator("input")).toHaveCount(3); await pick("سُلّم"); await expect(item.locator(".tag.ok")).toHaveText("سُلّم"); await expect(item.locator("input")).toHaveCount(0);
  await item.locator("[data-bxe]").click(); await pick("قيد التنفيذ"); await expect(item.locator("input:checked")).toHaveValue("wip", { timeout: 10_000 });
  expect((await get("billing")).invoices.find(x => x.id === X.id).xs.x1.st).toBe("wip");
});
