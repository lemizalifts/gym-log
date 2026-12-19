// One-time steps per sheet, opened on a second device of the same user (fresh localStorage, same sheet).
// D20 review auto-apply: phone A applied the suggestions for week 1, then the user cleared one decision (BC8 blank).
// Phone B has no gl.rvauto of its own; it must not apply week 1 again once the sheet's settings say it was done.
const { open, check } = require("../lib.js");
const fill = v => { while (v.length < 47) v.push(""); v[7] = "40"; [["10", "2"], ["9", "1"]].forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = "40"; }); };
const mut = D => { D.log.forEach(r => { if (r[0] === "1") fill(r); }); while (D.review.length < 3) D.review.push([]); const r = D.review[1]; while (r.length < 60) r.push(""); r[0] = "1"; r[53] = "ADD"; r[58] = "HOLD"; r[59] = "HOLD"; };
const wr = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || [])).map(d => d.range + "=" + d.values[0][0]).filter(x => /Weekly Review/.test(x));
const NOW = "2026-12-21T05:00:00";
(async () => {
  // phone A: applies week 1 and marks it in the settings that follow the sheet
  let h = await open({ now: NOW, hash: "#today", token: true, mut }); await h.ev("setTab = true; render(); 1"); await h.page.waitForTimeout(800);
  check("phone A: applies the week 1 suggestion and marks week 1 done in its settings", wr(h).includes("'Weekly Review'!BC8=ADD") && await h.ev("settings.rvAutoW") === 1, { w: wr(h), mark: await h.ev("settings.rvAutoW") });
  await h.browser.close();
  // phone B: fresh phone, the sheet's settings (read) carry the mark; the user's cleared BC8 stays blank
  h = await open({ now: NOW, hash: "#today", token: true, mut, settings: { rvAutoW: 1 } }); await h.ev("setTab = true; render(); 1"); await h.page.waitForTimeout(800);
  check("phone B: week 1 is not applied again (the cleared decision stays blank)", !wr(h).length && await h.ev(`rv(1, "BC") === ""`), wr(h));
  await h.browser.close();
  // phone B before its settings are read from the sheet: it waits, so it cannot apply before it knows
  h = await open({ now: NOW, hash: "#today", token: true, mut }); await h.page.waitForTimeout(800);
  check("phone B: nothing is applied before the sheet's settings are read", !wr(h).length, wr(h));
  await h.browser.close();
})();
