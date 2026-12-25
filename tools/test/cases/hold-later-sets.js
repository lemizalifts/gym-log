/* COA-15: Hold progress keeps the reps of the later sets too. Last time 10, 7, 6 gave 10, 8, 7. Without the switch nothing changes. */
const { open, check } = require("../lib.js");
const EX = "Leg press (feet low)";
const run = async (reps, settings, load2, sets = 3) => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { dob: "1990-06-01", exp: "3plus", ...settings },
    mut: D => { const v = D.log.find(r => r[0] === "1" && r[26] === EX); while (v.length < 34) v.push(""); v[7] = "100"; reps.forEach((r, k) => { v[8 + 2 * k] = String(r); v[9 + 2 * k] = "1"; v[29 + k] = k && load2 ? String(load2) : "100"; }); } });
  const r = await h.ev(`(() => { const x = rows.find(y => y.week === 2 && y.plain === "${EX}"); week = 2; day = x.day; applyMode(); x.sets = ${sets}; const c = coach(x); return { load: c.load, t: setReps(x, c, ${sets}), why: c.why }; })()`); r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
(async () => {
  const hold = { hold: "2026-12-20" };
  let a = await run([12, 9, 8], hold); check("Hold on, 12, 9, 8 last time: the same reps again", a.load === 100 && a.t.join() === "12,9,8", a);
  a = await run([12, 9, 8], {}); check("Hold off: later sets as before", a.t[1] > 9 && a.t[2] > 8, a);
  a = await run([12, 12, 12], hold); check("Hold on, 12, 12, 12: no set goes over last time", a.t.every(r => r <= 12) && a.t[0] === 12, a);
  a = await run([12, 9, 8], hold, 80); check("later sets at another load are no guide for this one", a.t[1] > 9, a);
  a = await run([12, 9, 7], hold, 0, 4); check("a fourth set that was not there last time does not go back up", a.t.join() === "12,9,7,7", a);
  a = await run([12, 4, 2], { ...hold, dob: "1954-06-01" }); check("age 72: no target under 3 reps", Math.min(...a.t) === 3, a);
  a = await run([12, 9, 8], { ...hold, units: { w: "lb" } }); check("pounds: Hold keeps the reps too", a.t.join() === "12,9,8", a);
  check("no page errors", !a.errs.length, a.errs);
})();
