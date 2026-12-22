/* The next load goes up by at most 10% a session, or by one step where the step is bigger (Periodisation 3.3,
   ACSM 2009: add 2-10%). A load taken down by over 10% in the same rep range is the new start: the coach
   does not read it as an off day and go back to the old load. */
const fs = require("fs"), path = require("path"), { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  const src = fs.readFileSync(path.join(__dirname, "coach-failed-set.js"), "utf8").match(/await h\.ev\(`(window\.MK[\s\S]*?)`\);\n/);
  await h.ev(src[1]);   // the same made-up history helper as coach-failed-set.js
  const sim = o => h.ev(`JSON.stringify(SIM(${JSON.stringify(o)}))`).then(JSON.parse), M = "Chest press machine", R = { n: M, reps: "10-15", rir: "0-1" };
  const eased = [{ sets: [[60, 13, 2], [60, 11, 0]] }, { sets: [[40, 15, 1], [40, 14, 1], [40, 15, 0]] }];

  for (const mode of ["careful", "std", "push"]) {
    await h.ev(`settings.strict = "${mode}"`);
    const r = await sim({ ...R, rir: mode === "careful" ? "1-2" : mode === "push" ? "0" : "0-1", hist: eased });
    check(`${mode}: 60 kg, then 40 kg: the next load is 40 to 44 kg`, r.load >= 40 && r.load <= 44, r);
  }
  await h.ev(`settings.strict = "std"`);
  let r = await sim({ ...R, hist: [{ sets: [[70, 25, 2], [70, 22, 1]] }] });
  check("a set far over the range: up, but at most 10%", r.load > 70 && r.load <= 77, r);
  check("... the reps are the top of the range", r.reps === 15, r);
  r = await sim({ ...R, hist: [{ sets: [[10, 25, 1], [10, 22, 0]] }] });
  check("10 kg with a 1 kg step: at most 11 kg", r.load === 11, r);
  r = await sim({ n: "Dumbbell shoulder press", reps: "8-12", rir: "1", hist: [{ sets: [[10, 30, 1], [10, 28, 0]] }] });
  check("a dumbbell step over 10%: one step, not two", r.load === 12.5, r);
  r = await sim({ n: "Weighted pull-up", reps: "6-10", rir: "1", hist: [{ sets: [[20, 18, 1], [20, 16, 0]] }] });
  check("pull-up with 20 kg added: one step", r.load === 22.5, r);

  // what must not change
  r = await sim({ ...R, hist: [{ sets: [[100, 14, 1], [100, 13, 0]] }, { sets: [[100, 10, 1], [100, 9, 0]] }] });
  check("a real off day at the same load still holds 100 kg", r.load === 100 && /off day/.test(r.why), r);
  r = await sim({ ...R, hist: [{ sets: [[100, 14, 1], [100, 13, 0]] }, { sets: [[92.5, 12, 1], [92.5, 11, 0]] }] });
  check("a cut of under 10% (first set of the day came in low) is still an off day: back to about 100 kg", r.load >= 95 && r.load <= 101.75, r);
  r = await sim({ ...R, hist: [{ sets: [[40, 20, 4], [40, 20, 4]] }] });
  check("every set with 4+ left: still finding the weight, no limit", r.load > 44, r);
  r = await sim({ n: "Barbell Bench Press", reps: "1-3", rir: "0-1", hist: [{ reps: "8-12", sets: [[100, 10, 0], [100, 9, 0]] }] });
  check("a heavy day after an 8-12 day may go up more than 10%", r.load > 110, r);
  const D = (wk, d, reps, sets) => ({ wk, d, reps, sets }), Q = { n: "Barbell Bench Press", rir: "1-2" };
  r = await sim({ ...Q, wk: 3, d: "D2", reps: "8-12", hist: [D(1, "D2", "8-12", [[100, 10, 1]]), D(1, "D5", "8-12", [[80, 12, 3]]), D(2, "D2", "8-12", [[100, 11, 1]]), D(2, "D5", "8-12", [[80, 12, 3]])] });
  check("a light day every other session: the heavy day stays at about 100 kg", r.load >= 95 && r.load <= 105, r);
  r = await sim({ ...Q, wk: 2, d: "D2", reps: "5-8", hist: [D(1, "D2", "5-8", [[100, 8, 1]]), D(1, "D5", "8-12", [[80, 12, 1]])] });
  check("a 5-8 day after an 8-12 day: the heavy day stays at about 100 kg", r.load >= 97.5 && r.load <= 105, r);
  r = await sim({ ...R, hist: [{ sets: [[100, 12, 1], [110, 0, 0]] }] });
  check("a failed set still wins: under 104.5 kg", r.load <= 104.5, r);
  r = await sim({ ...R, hist: [{ sets: [[70, 25, 1], [100, 0, 0]] }] });
  check("70 kg went up, 100 kg gave 0 reps: at most 77 kg", r.load >= 70 && r.load <= 77, r);
  for (const first of [[], [{ sets: [[40, 14, 1], [40, 13, 0]] }]]) {
    r = await sim({ ...R, hist: [...first, { sets: [[40, 15, 1], [40, 14, 0]] }, { sets: [[60, 11, 0], [60, 10, 0]] }, { sets: [[40, 15, 1], [40, 14, 0]] }] });
    check(`one heavy try between light sessions (${first.length + 3} sessions) is no pattern: at most 44 kg`, r.load >= 40 && r.load <= 44, r);
  }
  r = await sim({ ...R, hist: [{ sets: [[100, 13, 1], [100, 12, 0]] }, { sets: [[75, 15, 3], [75, 15, 3]] }] });
  check("25% less after a long break: back up by at most 10% a session", r.load > 75 && r.load <= 82.5, r);
  // a deload week and another machine are not a cut
  await h.ev(`settings.deloadW = [2]`);
  r = await sim({ ...R, wk: 3, hist: [{ sets: [[100, 13, 1], [100, 12, 0]] }, { sets: [[70, 10, 4], [70, 10, 4]] }] });
  check("after a deload week at 70 kg: back to 100 kg", r.load === 100, r);
  r = await sim({ ...R, wk: 4, hist: [{ sets: [[100, 13, 1], [100, 12, 0]] }, { sets: [[70, 10, 4], [70, 10, 4]] }, { sets: [[100, 13, 1], [100, 12, 1]] }] });
  check("one more week after the deload: still from 100 kg", r.load >= 100 && r.load <= 110, r);
  await h.ev(`settings.deloadW = []`);
  const V = async vr => JSON.parse(await h.ev(`(() => { SIM(${JSON.stringify({ ...R, wk: 3, hist: [{ sets: [[100, 13, 1], [100, 12, 0]], o: { vr: "Machine A" } }, { sets: [[70, 13, 1], [70, 12, 0]], o: { vr: "Machine B" } }] })}); const x = rows[rows.length - 1]; x.vr = ${JSON.stringify(vr)}; return JSON.stringify(coach(x)); })()`));
  r = await V("Machine A"); check("100 kg on machine A, then 70 kg on machine B: machine A stays at 100 kg", r.load >= 100 && r.load <= 110, r);
  r = await V("Machine B"); check("... and machine B stays at 70 kg", r.load >= 70 && r.load <= 77, r);
  check("no page errors", !h.errs.length, h.errs);
  await h.browser.close(); process.exit(process.exitCode || 0);
})();
