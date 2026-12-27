// Setup progress bar as plates on a bar (OB20 / preview "Bar 1"): each answered page loads one plate; sizes and colours step in threes.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ ls: { "gl.onboarded": false } });
  const bar = () => h.page.evaluate(() => { const p = document.querySelector(".onboard .obprog"), I = [...p.querySelectorAll("i")]; const cs = e => getComputedStyle(e);
    return { plates: p.classList.contains("plates"), n: I.length, on: I.filter(e => e.classList.contains("on")).length, h: I.slice(0, 4).map(e => cs(e).height), bg: I.slice(0, 3).map(e => cs(e).backgroundColor), fill: cs(I[0].querySelector("b")).display, rail: cs(p, "::before").height }; });
  // the plates spring past their height before they rest, and a slow machine is still in that spring after 700 ms
  const rest = async () => { await h.page.waitForTimeout(700); await h.page.waitForFunction(() => !document.querySelector(".onboard .obprog").getAnimations({ subtree: true }).length); };
  let b = await bar();
  ok(b.plates && b.n === (await h.ev("OB.length")) - 1, "the bar has one plate slot for each page after the first (" + b.n + ")");
  ok(b.on === 0 && b.h[0] === "8px", "no plate is loaded on the first page");
  ok(b.fill === "none", "the old fill line is hidden");
  await h.ev('ob.name = "Kyle Test"; ob.gender = "male"; ob.dir = 1; ob.step = 4; obShow(); 1');
  await rest();
  b = await bar();
  ok(b.on === 4, "4 plates are loaded on page 4 (" + b.on + ")");
  ok(b.h.join() === "20px,16px,12px,20px", "plate heights step 20, 16, 12 and repeat (" + b.h.join() + ")");
  ok(new Set(b.bg).size === 3, "the three plate sizes have three colours");
  await h.page.click(".obback"); await rest();
  ok((await bar()).on === 3, "Back takes one plate off");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
