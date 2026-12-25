/* Rulebook P16: the coach adds the normal progress of the lifter's training level (1%, 0.4% or 0.25% a week), by the days since the
   last session. It added 1% a session for everybody. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = (set, d1, d2, sets) => {
    Object.assign(settings, { dob: "", age: 30, exp: "" }, set);
    const mk = (r, week, day, s, load) => ({ added: false, orig: "Pendulum squat", r, week, day, name: "Pendulum squat", plain: "Pendulum squat", sets: 3, reps: "6-10", rir: "1", last: "", load, flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", at: "", lpd: "",
      s: Array.from({ length: 5 }, (_, k) => ({ reps: s[k] ? String(s[k][0]) : "", rir: s[k] ? String(s[k][1]) : "", load: s[k] ? load : "", split: "", part: "", side: "", v: "" })) });
    const x = mk(1001, ...d2, [], ""); rows = [mk(1000, ...d1, sets, "160"), x]; biasCache = null; gapMemo = null;
    const c = coach(x); return { load: c.load, reps: c.reps, pct: +((c.tr.grow - 1) * 100).toFixed(3), cap: c.tr.cap }; }`);
  const sim = (set, d1, d2, sets = [[8, 3], [7, 2], [7, 1]]) => h.ev(`JSON.stringify(SIM(${JSON.stringify(set)}, ${JSON.stringify(d1)}, ${JSON.stringify(d2)}, ${JSON.stringify(sets)}))`).then(JSON.parse);
  const wk = [[1, "D1"], [2, "D1"]];
  for (const [exp, pct] of [["start", 1], ["lt1", 1], ["1to3", 0.4], ["3plus", 0.25], ["", 0.4]]) { const r = await sim({ exp }, ...wk); check(`${exp || "not answered"}: ${pct}% after a week`, r.pct === pct, r); }
  let r = await sim({ exp: "3plus", age: 15 }, ...wk); check("under 18 counts as a new lifter: 1%", r.pct === 1, r);
  r = await sim({ exp: "start" }, [1, "D1"], [1, "D4"]); check("3 days later: 3/7 of the week's 1%", r.pct === 0.429, r);
  r = await sim({ exp: "3plus" }, [1, "D1"], [3, "D1"]); check("two weeks later: still one week's worth", r.pct === 0.25, r);
  const flat = [[7, 1], [6, 1], [6, 1]], a = await sim({ exp: "start" }, ...wk, flat), b = await sim({ exp: "3plus" }, ...wk, flat);
  check("the same session asks a trained lifter for one rep less than a new one", a.load === 160 && b.load === 160 && b.reps === a.reps - 1, { new: a, trained: b });
  r = await sim({ exp: "3plus" }, ...wk, [[8, 5], [8, 5], [8, 5]]); check("a trained lifter with 5 reps left still gets more load", r.load > 160, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ exp: "3plus" }, [1, "D1"], [2, "D1"], [[15, 1], [14, 1], [13, 1]]); rows.forEach(y => { y.reps = "15-20"; y.rir = "1-2"; }); rows[0].load = "20"; rows[0].s.forEach(z => { if (z.load) z.load = "20"; }); biasCache = null; gapMemo = null; const c = coach(rows[1]); return { load: c.load, reps: c.reps, why: c.why }; })())`));
  check("a session that met the plan keeps its load", r.load === 20 && r.reps === 15, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ exp: "3plus" }, [1, "D1"], [2, "D1"], [[10, 2]]); rows.forEach(y => { y.reps = "8"; }); rows[0].load = "60"; rows[0].s[0].load = "60"; biasCache = null; gapMemo = null; const c = coach(rows[1]); return { load: c.load, reps: c.reps }; })())`));
  check("a heavier load never comes with reps under the plan's range", r.load >= 60 && r.reps >= 8, r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
