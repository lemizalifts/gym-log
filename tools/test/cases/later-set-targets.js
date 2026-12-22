/* Later sets get their own rep target (Kyle's card, 22 Dec: "Own targets for sets 2 and 3"). Every set had the target of set 1.
   A drop such as 10, 8, 7 at one load is normal (Hypertrophy 6.2).
   Kyle's card, 22 Dec: it starts at once, also in a running block. */
const fs = require("fs"), path = require("path"), { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(fs.readFileSync(path.join(__dirname, "coach-failed-set.js"), "utf8").match(/await h\.ev\(`(window\.MK[\s\S]*?)`\);\n/)[1]);
  // the numbers on the card: the coach line, the grey target in each reps box, and the load
  await h.ev(`window.CARD = (o, log = []) => { const c = SIM(o), x = rows[rows.length - 1]; if (o.sets) x.sets = o.sets; log.forEach(([w, r, q], k) => { x.s[k] = { ...x.s[k], reps: String(r), rir: String(q), load: String(w) }; }); if (log.length) liveCalibrate(x, log.length - 1);
    const d = document.createElement("div"); d.innerHTML = card(x, rows.length - 1); const t = s => (d.querySelector(s) || {}).textContent || "";
    return { load: c.load, reps: c.reps, line: t(".coach .cv"), box: [...d.querySelectorAll("[data-a=reps]")].map(e => e.placeholder).slice(0, x.sets), lines: d.querySelectorAll(".card > div").length, bump: x._bump ? x._bump.msg + x._bump.w : "" }; }`);
  const C = (o, log) => h.ev(`JSON.stringify(CARD(${JSON.stringify(o)}, ${JSON.stringify(log || [])}))`).then(JSON.parse);
  const M = "Chest press machine", R = { n: M, reps: "8-12", rir: "1" }, S = (...r) => r.map(([a, q]) => [60, a, q]);

  let r = await C({ ...R, hist: [{ sets: S([10, 1], [9, 1], [8, 1]) }] });
  check("10, 9, 8 last time: set 1 as before, then one rep less a set", r.box.join() === `${r.reps},${r.reps - 1},${r.reps - 2}`, r);
  check("the coach line shows the same three numbers", r.line.includes(`× ${r.box.join(", ")} ·`), r.line);
  const steep = await C({ ...R, hist: [1, 2, 3].map(() => ({ sets: S([12, 1], [9, 1], [7, 1]) })) });
  check("a lift that loses 3 reps, then 2 more: a larger drop", +steep.box[0] - steep.box[1] >= 2 && +steep.box[0] - steep.box[2] >= 3, steep);
  const flat = await C({ ...R, hist: [1, 2, 3].map(() => ({ sets: S([10, 1], [10, 1], [10, 1]) })) });
  check("a lift that keeps its reps: no drop on set 2, one rep at most on set 3", flat.box[1] === flat.box[0] && flat.box[0] - flat.box[2] <= 1, flat);
  r = await C({ ...R, hist: [1, 2, 3].map(() => ({ sets: S([11, 3], [10, 2], [10, 1]) })) });
  check("the same reps with less in reserve is a drop too", +r.box[0] - r.box[2] >= 2, r);
  r = await C({ ...R, hist: [1, 2, 3].map(() => ({ sets: S([9, 0], [4, 0], [2, 0]) })) });
  check("never more than 2 reps under the plan's range", r.box.every(v => +v >= 6), r);
  r = await C({ n: "Barbell Bench Press", reps: "1-3", rir: "0-1", hist: [{ sets: [[120, 2, 1], [120, 1, 0]] }] });
  check("heavy sets: never under 1 rep", r.box.every(v => +v >= 1), r);
  r = await C({ n: "Barbell Back Squat", reps: "3-5", rir: "2", hist: [1, 2, 3].map(() => ({ sets: [[220, 4, 2], [220, 3, 1], [220, 3, 0]] })) });
  check("a plan for 3-5 reps: heavy sets stay in the range", r.box.every(v => +v >= 3), r);
  r = await C({ ...R, sets: 5, hist: [{ sets: S([12, 1], [11, 1], [10, 1]) }] });
  check("5 sets: targets never go up again", r.box.length === 5 && r.box.every((v, i) => !i || +v <= +r.box[i - 1]), r);
  r = await C({ ...R, hist: [{ sets: [[60, 12, 1], [40, 12, 1], [40, 12, 1]] }] });
  check("sets at another load say nothing about the drop", +r.box[0] - r.box[1] === 1, r);
  r = await C({ ...R, hist: [{ sets: S([12, 4], [8, 0], [7, 0]) }] });
  check("4+ in reserve on set 1 is no exact number: the start value is used", +r.box[0] - r.box[1] === 1, r);
  r = await C({ ...R, hist: [] }); check("no history: no made-up targets", r.box.every(v => v === "8"), r);

  const light = { reps: "12-15", sets: [[50, 15, 1], [50, 12, 1], [50, 9, 1]] }, heavy = { reps: "3-5", sets: [[75, 5, 1], [75, 5, 1], [75, 5, 1]] };
  r = await C({ ...R, reps: "3-5", hist: [light, heavy, light] }); check("reps lost on a light day do not lower the heavy day", r.box[0] - r.box[2] <= 1, r);
  r = await C({ ...R, rir: "0-1, last set F", hist: [1, 2, 3].map(() => ({ sets: S([10, 1], [9, 1], [9, 0]) })) });
  check("last set to failure: the rep in reserve is done too", r.box[2] === "9", r);

  // the check after each saved set follows the set's own target
  const H = { ...R, hist: [{ sets: S([8, 1], [7, 1], [6, 1]) }] };
  r = await C(H, S([8, 1], [7, 1])); check("set 2 at its own target (7 of 8-12): no 'heavier than planned'", r.box[0] === "8" && r.box[1] === "7" && !r.bump, r);
  r = await C(H, S([8, 1], [5, 0])); check("set 2 under its own target: the app still offers less load", /Heavier/.test(r.bump), r);

  // what must not change
  for (const hist of [[{ sets: S([12, 3], [12, 2], [12, 1]) }], [{ sets: S([10, 1], [9, 1], [8, 0]) }], [{ sets: [[60, 10, 1], [70, 0, 0]] }], [{ sets: S([8, 0], [6, 0], [5, 0]) }]]) {
    const b = await C({ ...R, hist }), a = JSON.parse(await h.ev(`JSON.stringify((c => ({ load: c.load, reps: c.reps }))(SIM(${JSON.stringify({ ...R, hist })})))`));
    check("the load and set 1 are the coach's own numbers", a.load === b.load && +b.box[0] === a.reps, [a, b]);
  }
  await h.ev("settings.deloadW = [2]"); r = await C({ ...R, wk: 2, hist: [{ sets: S([10, 1], [9, 1], [8, 1]) }] });
  check("deload week: every set the same easy target", r.box.every(v => v === r.box[0]), r);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
