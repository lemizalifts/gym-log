// Kyle 19 Dec 18:16: short plans follow the Hypertrophy Encyclopedia, and glute-first plans say why they look the way they do.
const { open, check } = require("../lib.js");
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true };
const build = (o, gender) => `(() => { settings.gender = ${JSON.stringify(gender || "male")}; settings.goals = ["muscle"];
  const p = pbBuild(Object.assign(pbDefaults(), { kit: "full", weeks: 9 }, ${JSON.stringify(o)}));
  return { ses: p.ses.map(s => ({ n: s.name, mins: s.mins, ex: s.ex.map(x => ({ n: x.name, g: x.group, peak: x.peak })) })), warn: p.warn, notes: p.notes, tot: p.tot, peak: p.peak }; })()`;
const groups = s => new Set(s.ex.map(x => x.g));
(async () => {
  const h = await open({ now: "2026-12-14T09:00:00", token: true, settings: FRIEND });
  // 1 day, 60 min (Dan): fits the time and is full body (§8.2), not 3 back lifts and no legs
  for (const pri of [[], ["Back", "Shoulders", "Biceps"]]) {
    const p = await h.ev(build({ exp: "int", days: 1, mins: 60, pri }));
    const s = p.ses[0], g = groups(s);
    check(`1 day 60 min (${pri.join(", ") || "no priority"}): fits the time`, s.mins <= 65, s.mins);
    check(`1 day 60 min (${pri.join(", ") || "no priority"}): chest, back, quads and hamstrings all trained`, ["Chest", "Back", "Quads", "Hamstrings"].every(x => g.has(x)), [...g]);
    check(`1 day 60 min (${pri.join(", ") || "no priority"}): no muscle has more than 2 exercises`, [...g].every(x => s.ex.filter(y => y.g === x).length <= 2), s.ex.map(x => x.g));
  }
  // 2 days, 45 min: every big muscle at least once a week
  { const p = await h.ev(build({ exp: "new", days: 2, mins: 45, pri: [] })), g = new Set(p.ses.flatMap(s => s.ex.map(x => x.g)));
    check("2 days 45 min: fits the time", p.ses.every(s => s.mins <= 50), p.ses.map(s => s.mins));
    check("2 days 45 min: chest, back, quads, hamstrings and shoulders each trained", ["Chest", "Back", "Quads", "Hamstrings", "Shoulders"].every(x => g.has(x)), [...g]); }
  // glutes first, new lifter, 4 days (Priya): squats and RDLs carry glute max; hip abduction for the upper glutes; the note says why
  { const p = await h.ev(build({ exp: "new", days: 4, mins: 60, pri: ["Glutes", "Quads", "Hamstrings"] }, "female"));
    const gl = p.ses.flatMap(s => s.ex.filter(x => x.g === "Glutes"));
    check("glutes first: the glute exercise is hip abduction", gl.length && gl.every(x => /abduct/i.test(x.n)), gl.map(x => x.n));
    check("glutes first: the note explains squats vs hip thrusts and how to add one", p.notes.some(t => /34 beginners/.test(t) && /similar amount/.test(t) && /side glutes/.test(t) && /Edit plan/.test(t)), p.notes);
    check("glutes first, new lifter: upper days have no leg work (12 sets a week need 2 sessions, §1.6)", p.ses.filter(s => /Upper/.test(s.n)).every(s => !s.ex.some(x => ["Glutes", "Quads", "Hamstrings"].includes(x.g))), p.ses.map(s => [s.n, s.ex.map(x => x.g).join()]));
    const lower = p.ses.find(s => /Lower/.test(s.n));
    check("glutes first: a lower day starts with a squat-type lift, not the isolation", lower && !/abduct/i.test(lower.ex[0].n), lower && lower.ex[0].n); }
  // quads first: glutes get no own exercise, and the note names the lifts that cover them
  { const p = await h.ev(build({ exp: "new", days: 4, mins: 60, pri: ["Quads", "Hamstrings", "Calves"] }));
    const t = p.notes.find(t => /your glutes/.test(t)) || "";
    check("glutes covered by compounds: the note names the lifts and how to add a glute exercise", /^Your .+ already give your glutes about \d+ sets a week/.test(t) && /Edit plan/.test(t), p.notes); }
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
