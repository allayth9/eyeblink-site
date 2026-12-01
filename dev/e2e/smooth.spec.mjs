// The edges that turn (the top bar, the pill of the current page) and the grain are layers the graphics card moves. They must stay
// animations of «transform» alone: anything else is styled and painted again on every frame (measured 30 Nov: half a mid-range
// phone's processor with the page standing still, and dropped frames on the home page). Nothing of theirs may widen the page,
// and the field of light must sleep while it has nothing to draw (the home page, until its end).
import { test, expect } from "@playwright/test";

test("the turning edges and the grain move by transform alone, and do not widen the page", async ({ page }) => {
  await page.goto("/pricing", { waitUntil: "load" });
  await expect(page.locator(".nav .bar.glass > .rim")).toHaveCount(1);
  const s = await page.evaluate(() => {
    const moves = {};
    for (const a of document.getAnimations()) { if (!a.animationName) continue; const set = new Set();
      for (const k of a.effect.getKeyframes()) for (const p of Object.keys(k)) if (!["offset", "computedOffset", "easing", "composite"].includes(p)) set.add(p);
      moves[a.animationName] = [...set].sort(); }
    const bar = document.querySelector(".nav .bar.glass"), pills = [...document.querySelectorAll(".nav-drop")];
    return { moves, barRing: getComputedStyle(bar, "::after").content, pills: pills.length, pillRims: pills.filter(p => p.querySelector(":scope > .rim")).length,
      pillRings: pills.map(p => getComputedStyle(p, "::after").content), body: document.body.scrollWidth, page: document.documentElement.scrollWidth, viewport: innerWidth };
  });
  expect(s.barRing).toBe("none");                       // the still ring steps aside once the turning one is there
  expect(s.pills).toBeGreaterThan(0);
  expect(s.pillRims).toBe(s.pills);
  expect(s.pillRings.every(c => c === "none")).toBe(true);
  expect(s.moves.rimTurn).toEqual(["transform"]);
  expect(s.moves.grain).toEqual(["transform"]);
  expect(s.body).toBeLessThanOrEqual(s.viewport);       // the square behind the ring is wider than the bar: it must not count as page width
  expect(s.page).toBeLessThanOrEqual(s.viewport);
});

test("an entrance lets go when it ends: nothing finished still holds a glass element's parent", async ({ page }) => {
  // held by fill «both», an animation keeps its element a backdrop root and the glass inside stops blurring (1 Dec: the menu on the
  // first visit to the home page, and the workspace's panels)
  for (const path of ["/", "/pricing"]) {
    await page.goto(path, { waitUntil: "load" });
    if (path === "/") expect(await page.evaluate(() => document.documentElement.classList.contains("op-play")), "the first visit plays the opening").toBe(true);
    await page.waitForTimeout(2600);   // the menu comes in at .5 s for .9 s; a heading rises for 1 s
    const held = await page.evaluate(() => { const out = new Set();
      for (const g of document.querySelectorAll(".glass")) for (let e = g.parentElement; e; e = e.parentElement)
        for (const a of e.getAnimations()) if (a.playState === "finished") out.add((e.className || e.tagName) + " " + a.animationName);
      return [...out]; });
    expect(held, path).toEqual([]);
  }
});

test("the field of light runs on an inner page and sleeps on the home page until its end", async ({ page }) => {
  // bg.js asks for its frames through one function, «run»: counting those requests shows whether its loop is awake
  await page.addInitScript(() => { const R = window.requestAnimationFrame.bind(window); window.__field = 0;
    window.requestAnimationFrame = cb => { if (cb && cb.name === "run") window.__field++; return R(cb); }; });
  const asked = async ms => { const a = await page.evaluate(() => window.__field); await page.waitForTimeout(ms); return (await page.evaluate(() => window.__field)) - a; };
  await page.goto("/pricing", { waitUntil: "load" });
  const on = await page.waitForSelector("canvas#field.on", { timeout: 10_000 }).catch(() => null);
  test.skip(!on, "the field did not load (three.js comes from a CDN): nothing to check");
  // awake is «more than a few requests», asleep is «none»: a slow machine (the runner on GitHub draws about ten frames a second) must pass too
  expect(await asked(1500)).toBeGreaterThan(4);
  await page.goto("/", { waitUntil: "load" });
  await page.waitForSelector("canvas#field.on", { timeout: 10_000 });
  await page.waitForTimeout(7000);                      // the opening plays, and the page glides down once
  expect(await asked(1500)).toBeLessThanOrEqual(2);     // nothing of the field is on screen up here: asleep
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1200);
  expect(await asked(1500)).toBeGreaterThan(4);        // the field by the footer is in view: awake
});
