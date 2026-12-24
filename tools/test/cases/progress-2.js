// Progress 2 (Kyle 18 Dec): newest records as one thin strip at the top of Progress; a new badge is a small tab from the top that taps go through.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#progress" });
  await h.page.waitForTimeout(1000);
  await h.ev('rows.filter(x => x.week <= 2 && x.day === "D1").forEach(x => { x.load = String(50 + 10 * x.week); x.s.forEach(z => { z.reps = "8"; z.rir = "1"; }); }); pWeek = 2; render(); 1');   // the strip follows the picked week (Kyle 20 Dec)
  await h.page.waitForTimeout(600);
  const nRec = +(await h.ev("records().filter(r => r.top && !r.y.arch && r.y.week === 2).length"));
  const s = await h.page.evaluate(() => { const e = document.querySelector("#view .recstrip"); return e ? { h: e.getBoundingClientRect().height, n: e.querySelectorAll(".c").length, first: e === document.querySelector(".ovcols").nextElementSibling, w: e.scrollWidth <= e.clientWidth + 1 } : null; });
  if (nRec) {
    ok(s && s.first, "the records strip is the line under the two columns (US46, Kyle 24 Dec)");
    ok(s && s.n === Math.min(3, nRec), "it shows " + Math.min(3, nRec) + " records of the picked week");
    ok(s && s.h <= 56 && s.w, "it is thin (" + (s && Math.round(s.h)) + " px) and does not overflow");
    await h.page.click("#view .recstrip"); await h.page.waitForTimeout(700);
    ok((await h.ev("location.hash")) === "#progress/strength" && (await h.ev("stTab")) === "records", "a tap opens Strength on the Records tab");
  } else { ok(!s, "no strip when there is no record"); }
  await h.ev('bdQueue.length = 0; bdQueue.push("Night owl"); badgeShow(); 1'); await h.page.waitForTimeout(700);
  const t = await h.page.evaluate(() => { const e = document.getElementById("bdtoast"), r = e.getBoundingClientRect(), c = getComputedStyle(e); return { h: r.height, top: r.top, pe: c.pointerEvents, txt: e.textContent, on: e.classList.contains("on") }; });
  ok(t.on && /Night owl/.test(t.txt), "the badge tab shows the badge name");
  ok(t.h <= 32 && Math.abs(t.top) < 1, "it is compact and hangs from the top edge (" + Math.round(t.h) + " px)");
  ok(t.pe === "none", "taps go through it");
  await h.page.screenshot({ path: "/tmp/p2.png" });
  await h.page.waitForTimeout(3300);
  ok(!(await h.page.evaluate(() => document.getElementById("bdtoast").classList.contains("on"))), "it goes back after 3 seconds");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
