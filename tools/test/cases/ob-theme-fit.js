// Setup fixes (Kyle 16 Dec): the last page never scrolls sideways; Light in setup turns setup light.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ ls: { "gl.onboarded": false } });
  for (const w of [320, 375, 430]) {
    await h.page.setViewportSize({ width: w, height: 700 });
    await h.ev('ob.name = "Kyle Test"; ob.goals = ["muscle"]; ob.step = OB.indexOf("done"); obShow(); 1'); await h.page.waitForTimeout(900);
    const r = await h.page.evaluate(() => { const s = document.querySelector(".obskins"), o = document.querySelector(".onboard"), W = document.documentElement.clientWidth, last = [...s.children].pop().getBoundingClientRect();
      return { sk: s.scrollWidth - s.clientWidth, ob: o.scrollWidth - o.clientWidth, right: last.right <= W, n: s.children.length }; });
    ok(r.sk <= 1 && r.ob <= 1 && r.right, `last page has no sideways scroll at ${w} px (${JSON.stringify(r)})`);
  }
  await h.page.click(".obskins .thtile:nth-child(2)");
  ok(await h.ev(`document.getElementById("obSkinN").textContent === (SKINS[settings.skin] || [""])[0]`), "theme name in the heading follows the tap");
  await h.ev('ob.step = OB.indexOf("phone"); obShow(); 1'); await h.page.waitForTimeout(900);
  const bg = () => h.page.evaluate(() => getComputedStyle(document.querySelector(".onboard")).backgroundColor);
  ok(await bg() === "rgb(14, 14, 14)", "setup starts dark");
  await h.page.click("[data-obtheme] [data-v=light]"); await h.page.waitForTimeout(900);
  ok(await bg() === "rgb(244, 241, 234)", "Light turns setup light");
  ok(await h.page.evaluate(() => getComputedStyle(document.querySelector(".obrow")).backgroundColor) === "rgb(255, 255, 255)", "setup cards turn light too");
  await h.page.click("[data-obtheme] [data-v=dark]"); await h.page.waitForTimeout(900);
  ok(await bg() === "rgb(14, 14, 14)", "Dark turns it back");
  // top rows keep every answer in view (Kyle 16 Dec 01:00)
  await h.page.setViewportSize({ width: 375, height: 667 });
  await h.ev('ob.name = "Kyle Calvert"; ob.wdays = [0, 2, 4]; ob.goals = []; ob.step = OB.indexOf("goals"); obShow(); 1'); await h.page.waitForTimeout(700);
  for (const g of ["muscle", "strength", "fatloss", "fitness", "health", "sport", "mobility", "cardio"]) { const b = await h.page.$(`[data-goal=${g}]`); if (b) { await b.click(); await h.page.waitForTimeout(80); } }
  ok(await h.page.evaluate(() => { const b = document.getElementById("obGstack"), W = b.getBoundingClientRect().right; return b.querySelectorAll("span").length >= 6 && [...b.querySelectorAll("span")].every(s => s.getBoundingClientRect().right <= W + 1); }), "every picked goal stays in view in the goal row");
  await h.ev('ob.step = OB.indexOf("split"); obShow(); 1'); await h.page.waitForTimeout(900);
  ok(await h.page.evaluate(() => { const b = document.getElementById("obChips"), f = b.firstElementChild, r = b.getBoundingClientRect(), q = f.getBoundingClientRect(); return f.textContent === "Kyle" && q.left >= r.left - 1 && b.scrollWidth <= b.clientWidth + 1; }), "name chip stays first and in view when the chip row is full");
  await h.ev('ob.step = OB.indexOf("phone"); obShow(); 1'); await h.page.waitForTimeout(700);
  ok(/Add to home screen/.test(await h.page.evaluate(() => document.querySelector("#obStage").textContent)), "phone page always shows how to add the app to the home screen");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  console.log(fail ? fail + " FAILED" : "all passed"); process.exit(fail ? 1 : 0);
})();
