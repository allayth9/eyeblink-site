// The Eyeblink Digital wing (2 Dec): /digital in both languages, every word from the panel's content (digital.wing, built into the
// page until the panel publishes it); the five layers closed at first, then open with the third one lit when its words are read
// (a computer: the middle of the screen) or swiped to (a phone: the row under the stack); no sideways scroll; and on the services
// page the fifth card, the last of the row, opens the wing.
import { test, expect } from "@playwright/test";

test("the wing and its card on the services page", async ({ browser }) => {
  for (const [base, h1] of [["/", "حضور رقمي يليق بما تبنيه"], ["/en/", "A digital presence worthy of what you build"]]) {
    for (const vp of [{ width: 1366, height: 860 }, { width: 390, height: 844 }]) {
      const ctx = await browser.newContext({ viewport: vp }), page = await ctx.newPage(), errs = [];
      await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
      page.on("pageerror", e => errs.push(e.message));
      await page.goto(base + "digital");
      await expect(page.locator(".dw-copy h1")).toHaveText(h1);
      expect(await page.evaluate(() => [...document.querySelectorAll('[data-t^="digital"]')].filter(e => !e.textContent.trim()).map(e => e.dataset.t))).toEqual([]);
      expect(await page.evaluate(() => [".dw-sl", ".dw-ly", ".dw-type", ".dw-stages li", ".dw-promises>div"].map(s => document.querySelectorAll(s).length).join(","))).toBe("5,5,4,10,3");
      // the stages carry their engineering terms (7 Dec): the Latin term above each name, the life cycle named as the NCA names it
      expect(await page.locator(".dw-stages .dw-sh .eyebrow").allTextContents()).toEqual(["DISCOVERY CALL", "REQUIREMENTS & SCOPE", "UX DESIGN", "UI DESIGN", "SYSTEM ARCHITECTURE", "DEVELOPMENT", "SECURITY TESTING", "QA & UAT", "DEPLOYMENT & GO-LIVE", "OPERATIONS & MAINTENANCE"]);
      await expect(page.locator("main")).toContainText("SSDLC");
      // both «start your project» buttons open the price list on its Eyeblink Digital tab (7 Dec)
      for (const sel of [".dw-copy .btn-primary", "a.eb-metal[data-t], a.eb-metal:has([data-t='digital.wing.cta.btn'])"]) await expect(page.locator(sel).first()).toHaveAttribute("href", "pricing#digital");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll").toBe(true);
      const stage = page.locator(".dw-stage");
      await expect(stage).not.toHaveClass(/open/);
      if (vp.width > 760) await page.evaluate(() => document.querySelectorAll(".dw-ly")[2].scrollIntoView({ block: "center" }));
      // a phone reads the five as a deck (6 Dec): the third card stuck in its place, the two before it reduced to their strips
      else await page.evaluate(() => { const li = document.querySelectorAll(".dw-ly")[2], pin = parseFloat(getComputedStyle(li).top);
        li.style.position = "relative"; const y = li.getBoundingClientRect().top + scrollY - pin; li.style.position = ""; scrollTo({ top: y, behavior: "instant" }); });
      await expect(stage).toHaveClass(/open/); await expect(stage).toHaveAttribute("data-on", "2");
      if (vp.width <= 760) await expect.poll(() => page.evaluate(() => [...document.querySelectorAll(".dw-ly")].slice(0, 2).every(li => li.classList.contains("under") && getComputedStyle(li.querySelector("p")).opacity === "0")), { message: "the cards under it keep only their strips (their words fade in half a second)" }).toBe(true);
      expect(errs, "no page errors").toEqual([]); await ctx.close();
    }
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 } }), page = await ctx.newPage();
    await ctx.addInitScript(() => { try { sessionStorage.setItem("eb-intro", "1"); } catch (_) {} });
    await page.goto(base + "services");
    const card = page.locator(".grid3 .dwcard");
    await expect(card).toHaveCount(1);
    expect(await card.evaluate(a => a.parentElement.lastElementChild === a)).toBe(true);
    await card.click(); await page.waitForURL(/\/digital$/); await expect(page.locator(".dw-copy h1")).toHaveText(h1);
    await ctx.close();
  }
});
