// Progress hunt 22 Dec: a Machines tab unit typed by hand ("LB", " lbs", "Lb.", "pounds", "Pin") was read as kg. An lb stack then
// scored 2.2 times too strong on Progress, and a pin stack, which should stay out of scores until measured, was scored as kg.
// Checks: every spelling reads as the unit it names, and the load counted for scores follows it.
const { open, check } = require("../lib.js");
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
const base = D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
(async () => {
  const h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#progress/strength", vp: [390, 844], mut: base });
  await h.page.waitForTimeout(600);
  const cases = [["lb", "lb"], ["LB", "lb"], [" lbs", "lb"], ["Lb.", "lb"], ["pounds", "lb"], ["KG", "kg"], ["kgs", "kg"], ["Pin", "pin"], ["PINS", "pin"], ["Number", "num"], ["", "kg"], ["stack", "kg"]];
  const got = await h.ev(`(() => { const n = "Seated leg curl", y = rows.find(z => mk(z) === n && loggedSets(z)); let i = machRow(n); if (i < 0) { D.mach.push([n]); i = D.mach.length - 1; } const v = D.mach[i]; while (v.length < 14) v.push("");
    return ${JSON.stringify(cases)}.map(([t]) => { v[9] = t; tagMemo = null; return [t, unitOf(n), trueLoad(y, num(y.load)), num(y.load)]; }); })()`);
  for (const [t, u, w, raw] of got) {
    const want = cases.find(c => c[0] === t)[1];
    const wOk = want === "lb" ? Math.abs(w - raw * 0.4536) < 0.01 : (want === "pin" || want === "num") ? w == null : Math.abs(w - raw) < 0.01;
    check(`Machines unit ${JSON.stringify(t)} reads as ${want} and counts ${want === "pin" || want === "num" ? "no load" : want === "lb" ? "the load x 0.4536" : "the load as kg"} (unit ${u}, load ${w})`, u === want && wOk, [u, w]);
  }
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
