/* Zoom, short and narrow screens (WCAG 1.4.4, 1.4.10, 2.5.8), found by tools/test/a11y-hunt.js on 22 Dec.
   Browser zoom makes the page narrower in CSS pixels: a 390 px phone at 150% is 260 px wide and at 200% (Android's
   largest text) 195 px; a 1366 x 768 PC at 200% is 683 x 384. A phone on its side is 568-844 x 320-390.
   1. Pinch zoom is allowed (no user-scalable=no or maximum-scale under 2 in the viewport tag).
   2. On short screens the bars that stay on screen leave at least half the window to read.
   3. On narrow screens a page title never breaks inside a word, and nothing scrolls sideways.
   4. On narrow screens no table cell is cut off: a wide table scrolls inside its card.
   5. On narrow screens the 0 1 2 3 4+ buttons on a set stay at least 24 px wide. */
const { open, check } = require("../lib.js"), { PROFILES } = require("../friends.js");
const owner = PROFILES.find(p => p.name === "owner");
const roomJs = () => { let t = 0, b = 0; for (const e of document.querySelectorAll("body *")) { const s = getComputedStyle(e); if (s.position !== "fixed" && s.position !== "sticky") continue; const r = e.getBoundingClientRect(); if (!r.width || r.width < innerWidth * 0.6 || r.height > innerHeight * 0.95 || s.visibility === "hidden" || e.closest(".sheet:not(.on),[hidden]")) continue; if (r.top <= 2) t = Math.max(t, r.bottom); else if (r.bottom >= innerHeight - 2) b = Math.max(b, innerHeight - r.top); } return Math.round(innerHeight - t - b); };
const splitJs = () => { const h = document.querySelector("#top h1"); if (!h) return null; const out = [];
  const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) for (const m of n.textContent.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const tops = new Set([...r.getClientRects()].map(x => Math.round(x.top))); if (tops.size > 1) out.push(m[0]); }
  return out; };
const cutJs = () => { const out = []; for (const td of document.querySelectorAll("table td, table th")) { const b = td.getBoundingClientRect(); if (!b.width || td.closest(".sheet:not(.on),[hidden]")) continue;
  let clip = null; for (let x = td.parentElement; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x).overflowX; if (o === "auto" || o === "scroll") { clip = "scroll"; break; } if (o === "hidden" || o === "clip") { clip = x; break; } }
  if (clip === "scroll") continue; const edge = clip ? clip.getBoundingClientRect().right : innerWidth; if (b.right > edge + 1) out.push(td.textContent.trim().slice(0, 20)); } return out; };
(async () => {
  // 1
  const html = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "..", "index.html"), "utf8"), vp = (html.match(/name="viewport" content="([^"]*)"/) || [])[1] || "";
  const max = vp.match(/maximum-scale=([\d.]+)/);
  check("viewport tag allows pinch zoom", !/user-scalable=(no|0)/.test(vp) && (!max || +max[1] >= 2), vp);
  // 2
  for (const [w, hgt, name] of [[568, 320, "phone on its side 568x320"], [667, 375, "phone on its side 667x375"], [683, 384, "PC 1366x768 at 200% zoom"]]) {
    const h = await open(Object.assign({}, owner.opt, { vp: [w, hgt], touch: w !== 683, hash: "#train" })); await h.page.emulateMedia({ reducedMotion: "reduce" });
    for (const r of ["train", "progress/strength", "plan"]) {
      await h.page.evaluate(r => { location.hash = "#" + r; }, r); await h.page.waitForTimeout(600);
      const room = await h.page.evaluate(roomJs);
      check(`${name} ${r}: at least half the window is left to read`, room >= hgt / 2, { room, of: hgt });
    }
    await h.browser.close();
  }
  // 3, 4, 5
  for (const [w, hgt, name, x] of [[195, 422, "phone at 200% zoom (195 px)"], [260, 562, "phone at 150% zoom (260 px)"], [280, 653, "foldable cover screen (280 px)"], [320, 568, "320 px with Larger text", { ts: "xl" }]]) {
    const h = await open(Object.assign({}, owner.opt, { vp: [w, hgt], touch: true, hash: "#today", settings: Object.assign({}, owner.opt.settings || {}, x || {}) })); await h.page.emulateMedia({ reducedMotion: "reduce" });
    for (const r of ["today", "train", "progress", "progress/strength", "progress/review", "plan", "plan/cardio", "me"]) {
      await h.page.evaluate(r => { location.hash = "#" + r; }, r); await h.page.waitForTimeout(600); await h.page.evaluate(() => document.fonts.ready.then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))));
      const [split, side, cut] = await h.page.evaluate(`[(${splitJs})(), document.scrollingElement.scrollWidth - innerWidth, (${cutJs})()]`);
      if (split) check(`${name} ${r}: page title breaks only between words`, !split.length, split);
      check(`${name} ${r}: nothing scrolls sideways`, side <= 0, { by: side });
      check(`${name} ${r}: no table cell cut off`, !cut.length, cut.slice(0, 5));
      if (r === "train") { const nar = await h.page.evaluate(() => [...document.querySelectorAll(".card .rir button")].filter(b => b.getClientRects().length).map(b => Math.round(b.getBoundingClientRect().width)).filter(v => v < 24));
        check(`${name} train: set buttons 0-4+ at least 24 px wide`, !nar.length, { widths: [...new Set(nar)] }); }
    }
    check(`${name}: no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
