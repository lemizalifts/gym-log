// A plan file whose Week column does not start at 1 (weeks 5 and 6 of a longer program) is a plan of its own weeks, as week tabs are.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#plan/import" });
  const run = weeks => h.ev(`JSON.stringify((p => p.weeks.map(W => W.w + (W.deload ? "d" : "") + ":" + W.sessions.map(s => s.name + "/" + s.ex.map(x => x.name + " " + x.sets + "x" + x.reps + "@" + x.start).join("+")).join(",")))(planFromTabs([{ name: "P", rows: ${JSON.stringify([["Week", "Day", "Exercise", "Sets", "Reps", "Weight"], ...weeks.map(([w, s, r, kg]) => [String(w), "Mon", "Squat", String(s), String(r), kg])])}, map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps", Weight: "w" } }])))`).then(JSON.parse);
  const a = await run([[5, 3, 5, "100kg"], [6, 4, 6, "105kg"]]);
  check("weeks 5 and 6: 2 weeks, each with its own sets and reps, newest start load", a.join("|") === "1:Mon/Squat 3x5@105|2:Mon/Squat 4x6@105", a);
  const b = await run([[1, 3, 5, "100kg"], [2, 4, 6, "105kg"]]); check("weeks 1 and 2 read the same as weeks 5 and 6", b.join() === a.join(), b);
  const c = await run([[5, 4, 5, "100kg"], [7, 2, 5, "80kg"]]); check("weeks 5 and 7: 3 weeks, the light one is week 3 and a deload", c.length === 3 && /^3d:/.test(c[2]) && /^2:/.test(c[1]), c);
  const d = await run([[5, 3, 5, "100kg"]]), e = await run([[1, 3, 5, "100kg"]]); check("only week 5: the same plan as only week 1", d.join() === e.join() && d.length === 9, d.length);
  check("no errors", !h.errs.length, h.errs); await h.browser.close();
})();
