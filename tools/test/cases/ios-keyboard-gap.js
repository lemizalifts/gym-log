/* Kyle's iPhone, 22 Dec: in the Home Screen app the tab bar floats about 60 px above the bottom of the screen on a Train page
   with no plan (Calisthenics, Hybrid, Conditioning), a page too short to scroll. Two fixes that moved the page from script
   failed on his phone: the first did nothing, and the second (a 20 px scroll nudge, up to 3 times) made the bar jump.
   The cause on record for this fault: with the black-translucent status bar iOS measures the window shorter by the status bar
   until the document is taller than that short window. Chromium does not have the fault, so this test proves what the app
   does: 1) the document of a short page is one status bar taller than the window, with no script; 2) the app never scrolls
   or resizes the page by itself, at the start, after the keyboard, or on return. It does not prove that iOS answers. */
const { open, check } = require("../lib.js");
const SAT = 59, FULL = 932, SHORT = FULL - SAT;
async function run({ standalone = true, tr, hash = "#train" }) {
  const h = await open({ hash, vp: [430, SHORT], touch: true, settings: { trMode: tr, styles: ["pump"] }, route: async page => page.addInitScript(([standalone, FULL]) => {
    Object.defineProperty(navigator, "standalone", { value: standalone }); Object.defineProperty(navigator, "userAgent", { value: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15" });
    Object.defineProperty(screen, "height", { value: FULL }); Object.defineProperty(screen, "width", { value: 430 });
    window.__moves = 0; for (const k of ["scrollBy", "scrollTo", "scroll"]) { const o = window[k]; window[k] = function () { window.__moves++; return o.apply(this, arguments); }; }
    addEventListener("DOMContentLoaded", () => { document.documentElement.style.setProperty("--sat", "59px"); new MutationObserver(() => { window.__moves++; }).observe(document.body, { attributes: true, attributeFilter: ["style"] }); });
  }, [standalone, FULL]) }), p = h.page;
  await p.waitForTimeout(300); await p.evaluate(() => { window.__moves = 0; });   // the first draw of a page may set the scroll to 0
  await p.waitForTimeout(2800);   // longer than the old nudge chain (600 ms + 3 x 600 ms)
  const read = () => p.evaluate(() => ({ doc: document.documentElement.scrollHeight, win: innerHeight, moves: window.__moves, y: scrollY, cls: document.documentElement.classList.contains("ioshome"), empty: /is not in your plan/.test(document.getElementById("top").innerText), view: document.body.scrollHeight, bar: Math.round(document.querySelector(".tabs").getBoundingClientRect().bottom) }));
  return { h, p, read, at: await read() };
}
(async () => {
  for (const [tr, name] of [["body", "Calisthenics"], ["iron", "Hybrid"], ["grind", "Conditioning"]]) {
    const r = await run({ tr }), a = r.at;
    check(`${name}, no plan: this is the empty page, and it is too short to scroll by itself`, a.empty && a.doc - SAT <= a.win, r.at);
    check(`${name}, no plan: the document is one status bar taller than the window, so iOS measures the full screen`, a.cls && a.doc === a.win + SAT, a);
    check(`${name}, no plan: the app does not scroll or resize the page by itself at the start`, a.moves === 0 && a.y === 0, a);
    if (tr === "body") {
      // the keyboard opens and closes in Feedback, then the app goes to the background and comes back
      await r.h.ev("openFeedback()"); await r.p.waitForTimeout(400); await r.p.fill("#fbtext", "a note"); await r.p.evaluate(() => { document.activeElement.blur(); document.querySelectorAll(".sheet.on").forEach(s => s.classList.remove("on")); });
      await r.p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); await r.p.waitForTimeout(2800);
      const b = await r.read(); check("after the keyboard and on return the app still does not move the page", b.moves === 0 && b.y === 0, b);
      await r.p.evaluate(() => { location.hash = "#me"; }); await r.p.waitForTimeout(500);
      const line = await r.p.evaluate(() => [...document.querySelectorAll("#view .f.wide label")].find(l => /Window height check/.test(l.textContent))?.innerText || "");
      check("Me > App shows the phone's own window and screen height in one plain sentence", /The window is \d+ px high and the screen is 932 px high\./.test(line), line);
    }
    check(`${name}: no page errors`, !r.h.errs.length, r.h.errs.slice(0, 3)); await r.h.browser.close();
  }
  const t = await run({ standalone: false, tr: "body" });
  check("a browser tab is left alone: no taller document, nothing moved", !t.at.cls && t.at.doc <= t.at.win && t.at.moves === 0, t.at);
  await t.p.evaluate(() => { location.hash = "#me"; }); await t.p.waitForTimeout(500);
  check("a browser tab shows no Window height check line", !(await t.p.evaluate(() => /Window height check/.test(document.getElementById("view").innerText))));
  await t.h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
