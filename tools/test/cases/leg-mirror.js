/* Conditioning 23.4 mirror lines: heavy leg lifting (4+ hard sets on leg lifts) yesterday or today shows in Plan > Cardio. */
const { open, check, lines } = require("../lib.js");
const run = async (dayBack, hard, now) => {
  const h = await open({ now: now || "2027-01-28T18:00:00", hash: "#plan/cardio", settings: { goals: ["fitness", "muscle"], age: "34", cplan: { start: "2027-01-25", goal: "fitness", novice: false } }, mut: D => { D.cardio = [["2027-01-25", "Bike", "30", "mod", "", "", "07:30"]]; } });
  await h.page.waitForTimeout(400); await lines(h);
  const o = await h.ev(`(() => { const dt = new Date(today0().getTime() - ${dayBack} * dayMs), p = planFor(dt);
    const legs = rows.filter(x => x.week === p.week && x.day === p.code && legLift(x)), up = rows.filter(x => x.week === p.week && x.day === p.code && !legLift(x));
    rows.forEach(x => { if (x.week === p.week && x.day === p.code) { x.hard = ""; x.s.forEach(s => s.reps = ""); } });
    if (${hard} > 0) { legs[0].s[0].reps = "8"; legs[0].hard = String(${hard}); }
    if (up[0]) { up[0].s[0].reps = "8"; up[0].hard = "6"; }
    cdForm.e = "hard"; render(); document.querySelectorAll("#view .stl").forEach(d => { d.open = true; });
    return { p, nLegs: legs.length, recent: legHeavyRecent(), row: [...document.querySelectorAll(".cpl-row")].map(r => r.innerText).join("|"), hint: (document.getElementById("cdLegHard") || {}).hidden };
  })()`);
  o.errs = h.errs; await h.browser.close(); return o;
};
(async () => {
  let a = await run(1, 5);
  check("test data: yesterday (Wed, D3) is a leg day", a.p && a.p.code && a.nLegs > 0, a);
  check("5 hard leg sets yesterday: the plan card shows the 48 h line", a.recent === "yesterday" && /Heavy yesterday/.test(a.row) && /48 h/.test(a.row), a);
  check("Hard effort picked: the sprint hint shows", a.hint === false, a);
  check("no errors", !a.errs.length, a.errs.slice(0, 2));
  a = await run(1, 3);
  check("3 hard leg sets (6 upper-body sets) yesterday: no line, no hint", a.recent === "" && !/Legs/.test(a.row) && a.hint === undefined, a);
  a = await run(0, 4, "2027-01-27T18:00:00");
  check("4 hard leg sets today: the 48 h line says today, no sprint hint", a.recent === "today" && /Heavy today/.test(a.row) && a.hint === undefined, a);
  check("no errors", !a.errs.length, a.errs.slice(0, 2));
})();
