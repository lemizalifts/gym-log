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
  ok((await chips()).length >= 5, "goal chip is there on the last page");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
