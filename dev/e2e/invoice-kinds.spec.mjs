// What an invoice is for (26 Dec): content, an installment of a client's site or app, or extra work on one. The studio writes the project
// down once (its value, its installments, and an invoice that was there before); a new invoice picks the installment and fills itself; the
// list tags and filters; the client reads the installment on the invoice and never the project's value. The server's own rules after it:
// one live invoice for an installment, a cancelled one frees it, a new value leaves invoiced installments alone, and none of it reaches the
// content report. On the local copy, with its own accounts.
import { test, expect } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.mjs";

const stamp = Date.now(), EM = `lamsa.${stamp}@example.test`, OTHER = `other.${stamp}@example.test`, today = new Date().toISOString().slice(0, 10);

test("an invoice says what it is for: a site's or an app's installment, extra work, or content", async ({ browser }) => {
  test.setTimeout(120_000);
  const client = await browser.newContext(), studio = await browser.newContext({ extraHTTPHeaders: { authorization: "Bearer " + ADMIN_PASSWORD } });
  const post = async (data, want = 200) => { const r = await studio.request.post("/api/work", { data }), j = await r.json(); expect(r.status(), data.action + " " + JSON.stringify(j)).toBe(want); return j; };
  const bill = async () => (await studio.request.get("/api/work?admin=1&view=billing")).json();
  for (const [ctx, email] of [[client, EM], [await browser.newContext(), OTHER]]) {
    expect((await ctx.request.post("/api/account", { data: { action: "register", name: "Lamsa", email, password: "e2e-pass-123456" } })).status()).toBe(200);
    expect((await studio.request.post("/api/access", { data: { action: "setRole", email, role: "client" } })).status()).toBe(200);
  }
  // an invoice from before the project was written down, paid by bank
  const I0 = (await post({ action: "invoice", client_email: EM, items: [{ desc: "دفعة أولى", qty: 1, unit: 3000 }], send: true, received: { method: "تحويل بنكي", date: today } }));

  const panel = await (await browser.newContext()).newPage(), errors = []; panel.on("pageerror", e => errors.push(e.message));
  await panel.goto("/admin/billing");
  await panel.locator('input[type="password"]:visible').fill(ADMIN_PASSWORD); await panel.keyboard.press("Enter");
  const row = no => panel.locator(".orow", { hasText: no });
  await expect(row(I0.no)).toBeVisible({ timeout: 15_000 });
  await expect(row(I0.no).locator(".kd"), "an older invoice counts as content").toHaveText("محتوى");

  // from a new invoice: the project does not exist yet, so it is written down first, and its first installment is the invoice above
  const amounts = (...want) => expect.poll(() => panel.locator(".dsch [data-dpa], .dsch .dpk .dsamt").evaluateAll(L => L.map(e => +(e.value || e.textContent).replace(/[^\d.]/g, "")))).toEqual(want);
  await panel.click("[data-bnew]"); await panel.selectOption(".bform [name=email]", EM);
  await panel.click(".bkind [data-dpnew]");
  await panel.fill('[data-dpv="name"]', "موقع لمسة"); await panel.fill('[data-dpv="value"]', "6000");
  await amounts(3000, 1500, 1500);
  // an amount typed as agreed stays to the cent, and the later ones share the rest; a percentage works as before
  await panel.fill('[data-dpa="0"]', "1450"); await amounts(1450, 2275, 2275); await expect(panel.locator('[data-dpp="0"]')).toHaveValue("24.17"); await expect(panel.locator(".dssum")).toHaveText("المجموع 100%");
  await panel.fill('[data-dpa="2"]', "2000"); await expect(panel.locator(".dssum"), "what is missing, in money").toContainText("ينقص $275");
  await panel.fill('[data-dpp="0"]', "40"); await amounts(2400, 1600, 2000);   // the third was typed: it stays
  await panel.fill('[data-dpa="2"]', ""); await panel.fill('[data-dpp="0"]', "40"); await amounts(2400, 1800, 1800);   // emptied, it shares again
  // the older invoice is not 40% of the value: the installment takes its amount, the others share the rest; let go, the percentages come back
  await panel.check('[data-dpk="0"]'); await amounts(3000, 1500, 1500);
  await expect(panel.locator('[data-dpp="0"]')).toHaveValue("50"); await expect(panel.locator('[data-dpp="0"]')).toBeDisabled();
  await panel.uncheck('[data-dpk="0"]'); await amounts(2400, 1800, 1800); await expect(panel.locator('[data-dpp="0"]')).toBeEnabled();
  await panel.check('[data-dpk="0"]');
  await expect(panel.locator('[data-dpl="0"] option')).toHaveText([I0.no + " · $3000"]);
  await panel.click(".dpf [type=submit]");

  // back on the invoice, on that project: the paid installment is locked, the next one is chosen and has filled the form
  const st = panel.locator(".bkind .inst .r");
  await expect(st).toHaveCount(4, { timeout: 10_000 });
  await expect(st.nth(0)).toContainText("مدفوعة"); await expect(st.nth(0).locator("input")).toHaveCount(0);
  await expect(st.nth(1)).toContainText("جاهزة للإصدار"); await expect(st.nth(1).locator("input")).toBeChecked();
  await expect(panel.locator(".bform [name=title]")).toHaveValue("موقع لمسة · الدفعة 2 من 3");
  await expect(panel.locator(".bitem [name=desc]")).toHaveValue("الدفعة الثانية: عند اعتماد تصاميم واجهة المستخدم (UI)"); await expect(panel.locator(".bitem [name=unit]")).toHaveValue("1500");
  await expect(panel.locator(".bscope-f"), "the content projects step aside").toBeHidden();
  // back to content and again: the form empties and fills, nothing is left behind
  await panel.click('[data-bkd=""]'); await expect(panel.locator(".bform [name=title]")).toHaveValue(""); await expect(panel.locator(".bscope-f")).toBeVisible();
  await panel.locator("[data-bkd]", { hasText: "موقع لمسة" }).click();
  await panel.check('[name=bds][value=extra]'); await expect(panel.locator(".bform [name=title]")).toHaveValue("موقع لمسة · أعمال إضافية"); await expect(panel.locator(".bitem [name=unit]")).toHaveValue("");
  await panel.locator("[name=bds]").first().check(); await panel.uncheck(".bform [name=send]"); await panel.click(".bform [type=submit]");
  await expect(panel.locator(".bkl .kd")).toHaveText("موقع", { timeout: 10_000 });

  let B = await bill(); const site = B.dprojects.find(p => p.client_email === EM), I2 = B.invoices.find(x => x.title === "موقع لمسة · الدفعة 2 من 3");
  expect(B.invoices.find(x => x.id === I0.id).title, "the linked invoice had no title: it takes its installment's").toBe("موقع لمسة · الدفعة 1 من 3");
  expect(site.stages.map(s => [s.amount, s.invoice && s.invoice.no, s.invoice && s.invoice.state])).toEqual([[3000, I0.no, "paid"], [1500, I2.no, "draft"], [1500, null, null]]);

  // the list: a tag on each row, and the filter by kind
  await panel.selectOption('[data-bf="kind"]', "d"); expect((await panel.locator(".orow .kd").allTextContents()).every(t => t !== "محتوى")).toBe(true); await expect(row(I2.no)).toBeVisible();
  await panel.selectOption('[data-bf="kind"]', "c"); await expect(row(I2.no)).toHaveCount(0);
  await panel.selectOption('[data-bf="kind"]', "");

  // ---- the server's own rules ----
  const s3 = site.stages[2].id, one = { action: "invoice", client_email: EM, items: [{ desc: "x", qty: 1, unit: 1500 }] };
  await post({ ...one, dproject: site.id, dstage: site.stages[1].id }, 409);   // it has a live invoice
  await post({ ...one, dproject: site.id, dstage: "ds_none" }, 404);
  await post({ ...one, currency: "€", dproject: site.id, dstage: s3 }, 409);   // not the project's currency
  await post({ ...one, client_email: OTHER, dproject: site.id, dstage: s3 }, 404);   // another client's project
  const cut = { action: "dprojectSave", id: site.id, kind: "site", name: "موقع لمسة", currency: "€" }, was = site.stages.map(s => ({ id: s.id, label: s.label, amount: s.amount }));
  await post({ ...cut, value: 6000, schedule: was.slice(0, 1).concat(was[2]) }, 409);   // an invoiced installment is not removed
  await post({ ...cut, value: 4000, schedule: was }, 400);   // less than what is invoiced
  await post({ ...cut, value: 6000, schedule: was.map((s, i) => i === 2 ? { ...s, amount: 10 } : s) }, 400);   // does not add up
  // a larger value: the invoiced installments keep their amounts, the rest goes to the others
  await post({ ...cut, value: 8000, schedule: [was[0], was[1], { ...was[2], amount: 1600 }, { label: "عند اكتمال التطوير البرمجي", amount: 1900 }] });
  const after = (await bill()).dprojects.find(p => p.id === site.id);
  expect(after.stages.map(s => s.amount)).toEqual([3000, 1500, 1600, 1900]); expect(after.currency, "amounts already invoiced keep their currency").toBe("$");
  const titles = async (...ids) => { const L = (await bill()).invoices; return ids.map(id => L.find(x => x.id === id).title); };
  expect(await titles(I0.id, I2.id), "the invoices follow the new number of installments").toEqual(["موقع لمسة · الدفعة 1 من 4", "موقع لمسة · الدفعة 2 من 4"]);
  // an older invoice of another amount, linked: the installment takes it and the rest is shared again; two linked to one invoice, or another currency, are refused
  const old = await post({ ...one, items: [{ desc: "x", qty: 1, unit: 700 }] }), two = { action: "dprojectSave", email: EM, kind: "store", name: "متجر لمسة", value: 1000, currency: "$" };
  await post({ ...two, schedule: [{ label: "أولى", link: old.id }, { label: "ثانية", link: old.id }] }, 409);
  await post({ ...two, currency: "€", schedule: [{ label: "أولى", link: old.id }, { label: "ثانية", amount: 300 }] }, 409);
  await post({ ...two, schedule: [{ label: "أولى", link: old.id }, { label: "ثانية", amount: 500 }] }, 400);
  const shop = await post({ ...two, schedule: [{ label: "أولى", link: old.id }, { label: "ثانية", amount: 300 }] });
  expect((await bill()).dprojects.find(p => p.id === shop.id).stages.map(s => [s.amount, s.invoice && s.invoice.total])).toEqual([[700, 700], [300, null]]);
  // moved to another client, an invoice leaves the project behind and its installment is free
  await post({ ...one, id: old.id, client_email: OTHER });
  const moved = (await bill()); expect(moved.invoices.find(x => x.id === old.id)).toMatchObject({ client_email: OTHER, dproject_id: null, dstage_id: null }); expect(moved.dprojects.find(p => p.id === shop.id).stages[0].invoice).toBeNull();
  await post({ action: "dprojectDelete", id: shop.id });
  // a cancelled invoice frees its installment; once it is invoiced again, the cancelled one does not come back
  await post({ action: "invoiceStatus", id: I2.id, status: "cancelled" });
  expect((await bill()).dprojects.find(p => p.id === site.id).stages[1].invoice).toBeNull();
  const again = await post({ ...one, title: "موقع لمسة · الدفعة 2 من 4", dproject: site.id, dstage: site.stages[1].id, send: true });
  await post({ action: "invoiceStatus", id: I2.id, status: "reopen" }, 409);
  await post({ action: "dprojectDelete", id: site.id }, 409);
  // a part payment keeps the installment open to the rest
  await post({ action: "invoicePay", id: again.id, amount: 500, method: "تحويل بنكي" });
  expect((await bill()).dprojects.find(p => p.id === site.id).stages[1].invoice.state).toBe("partial");
  // an existing invoice changes what it is for: its own title follows, and back to content it lets go
  const app = await post({ action: "dprojectSave", email: EM, kind: "app", name: "تطبيق لمسة", value: 90, currency: "$", schedule: [{ label: "كامل المبلغ", amount: 90 }] });
  const free = await post({ ...one, items: [{ desc: "Reel", qty: 1, unit: 90 }], send: true }), kind = async () => { const x = (await bill()).invoices.find(v => v.id === free.id); return [x.dproject_id, x.dstage_id, x.title]; };
  const full = (await bill()).dprojects.find(p => p.id === app.id).stages[0].id;
  expect((await post({ action: "invoiceKind", id: free.id, dproject: site.id, dstage: s3 }, 409)).error, "not that installment's amount").toBe("stage amount");
  const work = await post({ ...one, items: [{ desc: "Package", qty: 1, unit: 90 }], links: { extra: [{ name: "شعار", n: 1 }] } });
  expect((await post({ action: "invoiceKind", id: work.id, dproject: app.id, dstage: full }, 409)).error, "it bills content work").toBe("content work");
  await post({ action: "invoiceKind", id: free.id, dproject: app.id, dstage: full }); await post({ action: "invoiceCover", id: free.id }, 409); expect(await kind()).toEqual([app.id, full, "تطبيق لمسة · الدفعة 1 من 1"]);
  await post({ action: "invoiceKind", id: free.id, dproject: site.id, dstage: site.stages[0].id }, 409);
  await post({ action: "invoiceKind", id: free.id }); expect(await kind()).toEqual([null, null, ""]);
  await post({ action: "dprojectDelete", id: app.id });

  // the client: the installment on the invoice and in the list; never the project, its value or its percentages
  const mine = await (await client.request.get("/api/work?view=invoices")).json(), doc = await (await client.request.get("/api/work?invoiceDoc=" + again.id)).text();
  expect(mine.invoices.find(x => x.id === again.id).title).toBe("موقع لمسة · الدفعة 2 من 4"); expect(doc).toContain("موقع لمسة · الدفعة 2 من 4");
  for (const t of [JSON.stringify(mine), doc]) expect(t).not.toContain("8000");
  // the content report: this client's content invoice and nothing of the site's
  await post({ action: "project", client_email: EM, name: "برنامج أثر", type: "program" });
  await post({ action: "reportCfgSave", email: EM, every: 7, dow: 1, mode: "ask", projects: "all", inc: { done: 1, nums: 1, waiting: 1, next: 1, money: 1 } });
  const rep = await post({ action: "reportBuild", email: EM, from: today, to: today }), page = await (await studio.request.get("/api/work?admin=1&creportDoc=" + rep.id)).text();
  expect(page).toContain(free.no); expect(page).not.toContain(again.no);

  // the projects' own page, on a phone as well: nothing wider than the screen
  await panel.reload(); await panel.click("[data-dps]"); await expect(panel.locator(".dpc", { hasText: "موقع لمسة" }).locator(".inst .r")).toHaveCount(4);
  // an amount changed there is kept as typed, and saving again with nothing changed moves nothing
  const site2 = async () => (await bill()).dprojects.find(p => p.id === site.id).stages.map(s => s.amount), edit = panel.locator(`[data-dpe="${site.id}"]`);
  await edit.click(); await panel.fill('[data-dpa="2"]', "1450.5"); await amounts(3000, 1500, 1450.5, 2049.5); await panel.click(".dpf [type=submit]"); await expect(edit).toBeVisible({ timeout: 10_000 });
  await edit.click(); await panel.click(".dpf [type=submit]"); await expect(edit).toBeVisible({ timeout: 10_000 }); expect(await site2()).toEqual([3000, 1500, 1450.5, 2049.5]);
  // typed cents survive a stage added on a later visit (1450 of 4333 reads 33.46%, which is 1449.82)
  const odd = await post({ action: "dprojectSave", email: EM, kind: "app", name: "تطبيق ثانٍ", value: 4333, currency: "$", schedule: [{ label: "أ", amount: 1450 }, { label: "ب", amount: 2883 }] });
  await panel.reload(); await panel.locator("[data-dps]").click(); await panel.locator(`[data-dpe="${odd.id}"]`).click(); await panel.click("[data-dpadd]"); expect(await panel.locator('[data-dpa="0"]').inputValue()).toBe("1450");
  await panel.click(".dpf [data-dpx] >> nth=0");
  await panel.setViewportSize({ width: 390, height: 844 }); expect(await panel.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
