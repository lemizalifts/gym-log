// T52 (Progress hunt 22 Dec): on a slow phone (Chrome CPU x6) every Progress tab froze for 2 to 6 s with a full block of sets.
// Cause: each lift looked itself up by walking the 1,000-name catalogue (catOf, catMatch), every set re-ran the 25-step %1RM
// curve (pctFor), and each record sorted the whole log to find the session before it (lifeTags).
// Checks: the catalogue is not walked per lift, pctFor gives the same numbers, and each tab renders in under 2.5 s at CPU x6.
const { open, check } = require("../lib.js");
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
const full = D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
(async () => {
  for (const [tag, vp] of [["phone", [390, 844]], ["PC", [1440, 900]]]) {
    const h = await open({ now: "2027-06-20T09:00:00", token: true, hash: "#today", vp, mut: full });
    let walks = 0;
    for (const s of ["overview", "strength", "body", "review"]) { await h.page.evaluate(s => { location.hash = "#progress/" + s; }, s); await h.page.waitForTimeout(700);
      walks += await h.ev(`(() => { let n = 0; const f = CAT.find; CAT.find = function (...a) { n++; return f.apply(this, a); }; try { render(); } finally { CAT.find = f; } return n; })()`); }
    check(`${tag} the catalogue is not walked once per lift on Progress (walks: ${walks})`, walks < 20, walks);
    const same = await h.ev(`typeof pctMemo === "object" && [[8, "main"], [3.5, "main"], [12.25, "lower"], [1, "main"]].every(([r, f]) => { const c = pctFor(r, f); pctMemo.clear(); return Math.abs(c - pctFor(r, f)) < 1e-9 && pctFor(r, f) === pctFor(r, f); })`);
    check(`${tag} pctFor gives the same % as the curve`, same === true);
    const cdp = await h.page.context().newCDPSession(h.page); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    const t = {}; for (const s of ["overview", "strength", "body", "review"]) { await h.page.evaluate(s => { location.hash = "#progress/" + s; }, s); await h.page.waitForTimeout(1500); t[s] = Math.round(await h.ev("(() => { const t0 = performance.now(); render(); return performance.now() - t0; })()")); }
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    check(`${tag} each Progress tab renders in under 2.5 s at CPU x6 with a full block`, Object.values(t).every(v => v < 2500), t);
    // a pixel effect scrolled off screen (the Progress campfire) kept drawing every frame: about 114 ms of work per second here
    await h.page.evaluate(() => { location.hash = "#progress/overview"; }); await h.page.waitForTimeout(1500); await h.page.evaluate(() => scrollTo(0, 0)); await h.page.waitForTimeout(300);
    const off = await h.page.evaluate(() => [...document.querySelectorAll("canvas[data-pfx]")].filter(c => { const b = c.getBoundingClientRect(); return b.width && (b.bottom < 0 || b.top > innerHeight); }).length);
    if (off) { const pc = await h.page.context().newCDPSession(h.page); await pc.send("Performance.enable"); const g = async () => (await pc.send("Performance.getMetrics")).metrics.find(x => x.name === "TaskDuration").value;
      const a = await g(); await h.page.waitForTimeout(3000); const ms = Math.round((await g() - a) * 1000 / 3);
      check(`${tag} an off-screen pixel effect does no work (${ms} ms per second, ${off} off screen)`, ms < 30, ms); }
    else check(`${tag} an off-screen pixel effect does no work (no effect off screen at this size)`, true);
    check(`${tag} no page errors`, !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close();
  }
})();
