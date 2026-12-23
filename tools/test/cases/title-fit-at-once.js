// A redraw put the full-size page title back for one frame, so "Progress" broke inside the word at 280 px until the next frame.
// a11y-zoom.js failed at random when a late redraw (data or a lazy file) came just before its measurement.
const { open, check } = require("../lib.js"), { PROFILES } = require("../friends.js");
(async () => {
  const h = await open(Object.assign({}, PROFILES.find(p => p.name === "owner").opt, { vp: [280, 653], touch: true, hash: "#progress" })); await h.page.waitForTimeout(1500);
  const lines = await h.ev(`(async () => { render(); await Promise.resolve(); await Promise.resolve();
    const r = document.createRange(); r.selectNodeContents(document.querySelector("#top h1")); return new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; })()`);
  check("the title fits before the redraw is painted", lines === 1, lines);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
