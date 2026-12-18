// First setup screen (RW17): the mark lands with one ring, the two words close in from each side, a line draws under them.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ ls: { "gl.onboarded": false } });
  const g = () => h.page.evaluate(() => { const q = s => document.querySelector(".onboard .obhello " + s), cs = e => getComputedStyle(e), r = e => e.getBoundingClientRect();
    const wl = q(".obwl"), wr = q(".obwr"), ul = q(".obul"), ring = q(".obring"), wm = q(".obwm"), mark = q(".obmark");
    return { names: [wl, wr, ul, ring].map(e => cs(e).animationName), text: wm.textContent.replace(/\s+/g, " ").trim(), label: wm.getAttribute("aria-label"), ringOp: cs(ring).opacity, ulW: r(ul).width, wmW: r(wm).width, op: [wl, wr].map(e => cs(e).opacity), tx: [wl, wr].map(e => cs(e).transform), markW: r(mark).width, over: document.documentElement.scrollWidth > innerWidth }; });
  let a = await g();
  ok(a.names.join() === "obWl,obWr,obUl,obRing", "the two words, the line and the ring each have their animation (" + a.names.join() + ")");
  ok(/^Training Log ?BY GYM NUT$/.test(a.text) && a.label === "Training Log by Gym Nut", "the words did not change (" + a.text + ")");
  await h.page.waitForTimeout(1500);
  a = await g();
  ok(a.op.join() === "1,1" && a.tx.every(t => t === "none" || t === "matrix(1, 0, 0, 1, 0, 0)"), "after 1.5 s the two words are at rest and fully visible");
  ok(a.ringOp === "0", "the ring is gone");
  ok(a.ulW > 100 && a.ulW < a.wmW, "the line is under the words (" + Math.round(a.ulW) + " px)");
  ok(a.markW > 100 && !a.over, "the mark shows and the page does not scroll sideways");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.page.screenshot({ path: "/tmp/ob-first.png" });
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
