// Lab 3 picks, batch 1. TN13: +15 / -15 on the rest timer show a small block at the end of the bar. PN12: today's row in the plan glows (the glow is on its ::before/::after layers since PR 417).
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-19T10:00:00" });   // a training day: a Rest row today has no glow (Kyle 20 Dec, train-plan-20dec.js)
  await h.page.waitForTimeout(800);
  await h.ev('tEnd = Date.now() + 60000; tTot = 60000; $("timer").classList.add("on", "keep"); tick(); 1');
  const end0 = +(await h.ev("tEnd"));
  await h.page.click("#tPlus");
  let n = await h.page.evaluate(() => document.querySelectorAll("#timer .tblk").length);
  ok(n === 1, "+15 shows one block on the timer bar");
  ok(Math.abs(+(await h.ev("tEnd")) - end0 - 15000) < 50, "+15 still adds 15 seconds");
  await h.page.waitForTimeout(800);
  ok((await h.page.evaluate(() => document.querySelectorAll("#timer .tblk").length)) === 0, "the block is removed after it lands");
  await h.page.click("#tMinus");
  ok((await h.page.evaluate(() => document.querySelectorAll("#timer .tblk").length)) === 1 && Math.abs(+(await h.ev("tEnd")) - end0) < 50, "-15 lifts a block off and takes 15 seconds off");
  await h.page.waitForTimeout(500);
  await h.ev('$("timer").classList.remove("on", "keep"); clearInterval(tInt); location.hash = "#plan"; 1'); await h.page.waitForTimeout(900);
  const g = await h.page.evaluate(() => { const t = document.querySelector(".dayrow.today"), o = document.querySelector(".dayrow:not(.today)"); return t ? { an: getComputedStyle(t, "::after").animationName, sh: getComputedStyle(t, "::after").boxShadow, osh: o ? getComputedStyle(o).boxShadow : "none", n: document.querySelectorAll(".dayrow.today").length } : null; });
  ok(g && g.n === 1 && g.an === "dayLit" && g.sh !== "none", "today's row in the plan has the glow");
  ok(g && g.osh === "none", "other days have no glow");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.page.screenshot({ path: "/tmp/b1.png" });
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
