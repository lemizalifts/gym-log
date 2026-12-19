// Setup: answers pile up as chips (OB19), depth layer follows the step (OB23), chips leave on the last page (OB26).
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ ls: { "gl.onboarded": false } });
  const chips = () => h.page.evaluate(() => [...document.querySelectorAll("#obChips span")].map(s => s.textContent));
  ok((await chips()).length === 0, "no chips on the hello page");
  await h.ev('ob.name = "Kyle Test"; ob.step = OB.indexOf("goals"); obShow(); 1');
  await h.page.waitForTimeout(700);
  const c = await chips();
  ok(c[0] === "Kyle", "first chip is the first name");
  ok(c.length === 4, "name, age, height and weight are chips on the goals page (" + c.join(", ") + ")");
  ok(await h.page.evaluate(() => getComputedStyle(document.querySelector(".onboard")).getPropertyValue("--obs").trim()) === String(await h.ev("ob.step")), "--obs holds the step for the depth layer");
  ok(await h.page.evaluate(() => document.querySelectorAll(".obdepth i").length) === 3, "depth layer has 3 shapes");
  await h.ev('ob.goals = ["muscle"]; ob.step = OB.indexOf("done"); obShow(); 1');
  await h.page.waitForTimeout(300);
  ok(await h.page.evaluate(() => document.getElementById("obChips").dataset.fin) === "1", "chips play the finale on the last page");
  ok((c2 => c2.some(t => /Build muscle/i.test(t)) && c2.reduce((a, t) => a + (/^\+\d+$/.test(t) ? +t.slice(1) : 1), 0) >= 5)(await chips()), "goal chip is there on the last page (older answers may fold into +N)");
  // batch C: goal row (OB9), stairs (OB12), word slot (OB18), typed reasons (OB24)
  await h.ev('ob.t = 0; ob.goals = []; ob.step = OB.indexOf("goals"); obShow(); 1'); await h.page.waitForTimeout(500);
  ok(/Pick all that fit/.test(await h.page.evaluate(() => document.getElementById("obGstack").textContent)), "goal row starts as the hint line");
  await h.page.click("[data-goal=strength]"); await h.page.click("[data-goal=muscle]");
  ok((await h.page.evaluate(() => [...document.querySelectorAll("#obGstack span")].map(s => s.textContent).join("|"))) === "✓Get stronger|✓Build muscle", "goal row shows every pick with a tick, no order numbers (Kyle 19 Dec: goals have no order)");
  ok(await h.page.evaluate(() => !!document.querySelector(".obpage h1 .obw > i")), "headline words sit in slots");
  await h.ev('ob.t = 0; ob.exp = ""; ob.step = OB.indexOf("exp"); obShow(); 1'); await h.page.waitForTimeout(500);
  ok(await h.page.evaluate(() => document.querySelector(".obhop").hidden), "stair marker is hidden before a pick");
  await h.page.click(".obstairs .obopt:nth-of-type(3)"); 
  ok(await h.page.evaluate(() => { const m = document.querySelector(".obhop"); return !m.hidden && m.style.getPropertyValue("--at") === "2"; }), "stair marker hops to step 3");
  await h.page.waitForTimeout(900);
  await h.ev('ob.t = 0; ob.step = OB.indexOf("why"); obShow(); 1'); await h.page.waitForTimeout(200);
  const ty = () => h.page.evaluate(() => [...document.querySelectorAll("[data-obtype]")].map(e => [e.querySelector(".tyon").textContent.length, e.getAttribute("aria-label").length]));
  const t0 = await ty(); await h.page.waitForTimeout(4500); const t1 = await ty();
  ok(t0.every(x => x[0] === 0) && t1.every(x => x[0] === x[1]), "reasons start empty and end fully typed");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
