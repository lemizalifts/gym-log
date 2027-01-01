/* A phone refuses a buzz until the first tap after the app opens, and Chrome logs an error for it. A badge from a set that
   another phone logged shows while the app opens, before any tap. No h.ev before the pop-up: an evaluate counts as a tap. */
const { open, check } = require("../lib.js"), { FakeSheet } = require("../monkey-sheet.js"), { fill } = require("../friends.js"), fs = require("fs"), path = require("path");
(async () => {
  let shown; const pop = new Promise(r => { shown = r; }), D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
  fill(D.log.find(r => r[0] === "1" && r[1] === "D1" && r[2]), "40", [["8", "2"]]);   // in the sheet, not on this phone yet
  const h = await open({ hash: "#train", token: true, sheet: new FakeSheet(D), settings: { haptics: true }, route: async page => {
    page.on("console", m => { if (m.text() === "badge shown") shown(true); });
    await page.addInitScript(() => new MutationObserver((_, o) => { if (document.querySelector("#bdtoast.on")) { o.disconnect(); setTimeout(() => console.log("badge shown"), 50); } }).observe(document, { subtree: true, childList: true, attributes: true })); } });
  check("a badge earned on another phone pops up while the app opens", await Promise.race([pop, h.page.waitForTimeout(20000)]) === true);
  check("no buzz is asked for before the first tap", !h.errs.length, h.errs);
  await h.page.mouse.click(195, 300);
  check("after a tap the buzz works", await h.page.evaluate(() => { let n = 0; navigator.vibrate = () => { n++; return true; }; window.__ev('haptic("tap")'); return n; }) === 1);
  await h.browser.close();

  // a round timer that ran when the app closed opens again and gives its cues, also before any tap
  const t = Date.now(), t2 = await open({ hash: "#train", settings: { haptics: true, styles: ["pump", "grind"], trMode: "grind", ttGrind: { set: 1, days: 3, mins: 30, eq: ["db"], pull: "1-4", start: "2026-09-07" } },
    ls: { "gl.ttT": { s: { fmt: "emom", every: 20, rounds: 400, st: [{ id: "x", n: "Row", a: "" }] }, o: { warm: false, cool: false }, sg: Array.from({ length: 400 }, () => ({ k: "work", t: 4, n: "Row" })), i: 0, left: 4, el: 0, plus: 0, rung: 0, chip: 0, paused: false, t0: t, work: 0, last: t, tc: "#555" } } });
  await t2.page.waitForTimeout(6000);   // at least one 3-2-1 and one new round
  check("a timer that opens again asks for no buzz before the first tap", !t2.errs.length, t2.errs.slice(0, 1));
  check("... and it runs", await t2.ev('$("tttimer")?.hidden === false && JSON.parse(localStorage.getItem("gl.ttT")).i > 0'));
  await t2.browser.close();
})();
