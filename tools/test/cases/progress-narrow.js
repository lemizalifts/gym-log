// C21 (Progress hunt 22 Dec): at 320 px the Review "Next week's loads" table ran 6 px past its card, so the "Why" column was
// cut at the card edge. Checks: no Review or Strength table runs past its card, and nothing errors.
// The title check is a guard only: fitTitle (PR 412) already keeps "Progress" on one line, and this PR does not change the title.
const { open, check } = require("../lib.js");
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
// loads over 100 kg too, so a number like "107.5" would show if it were split across lines
const base = D => D.log.forEach((r, i) => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String((i % 2 ? 100 : 30) + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
(async () => {
  for (const w of [320, 360, 375, 414, 1440]) {
    const h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#progress", vp: [w, 800], mut: base });
    await h.page.waitForTimeout(600);
    const t = await h.page.evaluate(() => { const e = document.querySelector("#top h1"); const lh = parseFloat(getComputedStyle(e).fontSize) * 1.6; return { h: Math.round(e.getBoundingClientRect().height), lh: Math.round(lh), txt: e.textContent }; });
    check(`${w} px the Progress title sits on one line (height ${t.h}, one line < ${t.lh})`, t.txt === "Progress" && t.h < t.lh, t);
    for (const s of ["review", "strength"]) {
      await h.page.evaluate(s => { location.hash = "#progress/" + s; }, s); await h.page.waitForTimeout(900);
      const out = await h.page.evaluate(() => [...document.querySelectorAll("#view table")].map(tb => { const c = tb.closest("section,.card") || tb.parentElement; const cr = c.getBoundingClientRect(), r = tb.getBoundingClientRect(); return r.width && r.right > cr.right + 0.5 ? `${tb.className} ${Math.round(r.right)}>${Math.round(cr.right)}` : ""; }).filter(Boolean));
      check(`${w} px ${s}: no table runs past its card`, !out.length, out);
      const cut = await h.page.evaluate(() => { const bad = []; document.querySelectorAll("#view .ritab td").forEach(td => { const t = td.firstChild; if (!t || t.nodeType !== 3) return; for (const m of t.data.matchAll(/\d+(\.\d+)?/g)) { const rg = document.createRange(); rg.setStart(t, m.index); rg.setEnd(t, m.index + m[0].length); if (rg.getClientRects().length > 1) bad.push(t.data); } }); return bad.slice(0, 3); });
      check(`${w} px ${s}: no number in a table is split across two lines`, !cut.length, cut);
    }
    check(`${w} px no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
