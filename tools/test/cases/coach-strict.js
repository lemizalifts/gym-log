/* BS28 (1.144.0): coach strictness. Careful +1 / Push -1 reps in reserve; Auto follows the first goal. */
const { open, check } = require('../lib.js');
const rirs = h => h.ev('(() => { week = planFor(today0()).week; day = planFor(today0()).code; applyMode(); return JSON.stringify(dayRows(week, day).map(x => [x.rirBase, x.rir])); })()').then(JSON.parse);
(async () => {
  let h = await open({ now: '2026-12-21T09:00:00', hash: '#today', settings: { goals: ['muscle'] } });
  // Kyle 21 Dec, Hypertrophy Encyclopedia §1.3: Push keeps heavy barbell squat, bench and deadlift at 1 or more reps in reserve
  check('shiftRir with a floor of 1: 1-2 = 1, 2-3 = 1-2, 0 stays 0', await h.ev('[shiftRir("1-2", -1, 1), shiftRir("2-3", -1, 1), shiftRir("0", -1, 1)].join("|")') === '1|1-2|0');
  check('heavySBD: barbell squat, bench press, deadlift yes; front squat, DB bench, RDL no', await h.ev('JSON.stringify(["Barbell back squat", "Squat", "Barbell Bench Press", "Deadlift", "Trap bar deadlift", "Front squat", "Dumbbell bench press", "Romanian deadlift", "Hack squat"].map(heavySBD))') === JSON.stringify([true, true, true, true, true, false, false, false, false]));
  check('shiftRir: 1-2 +1 = 2-3, 0-1 -1 = 0, 2 -1 = 1', await h.ev('[shiftRir("1-2", 1), shiftRir("0–1", -1), shiftRir("2", -1)].join("|")') === '2-3|0|1');
  let r = await rirs(h); check('muscle goal, Auto = Standard: plan as written', r.every(([b, v]) => b === v), r.slice(0, 3));
  await h.browser.close();
  // goals have no order (Kyle 19 Dec): Careful = health or mobility without a lifting goal; health + muscle stays Standard
  h = await open({ now: '2026-12-21T09:00:00', hash: '#today', settings: { goals: ['health', 'muscle'] } });
  r = await rirs(h); check('health + muscle, Auto = Standard: plan as written', r.every(([b, v]) => b === v), r.slice(0, 3));
  await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#today', settings: { goals: ['health'] } });
  r = await rirs(h); check('health only, Auto = Careful: 1 more in reserve', r.every(([b, v]) => v === (b.replace(/\d+/g, n => +n + 1))), r.slice(0, 3));
  await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#today', settings: { goals: ['health'], strict: 'push' } });
  r = await rirs(h); check('Push chosen: 1 fewer, never below 0', JSON.stringify(r.slice(0, 3)) === JSON.stringify([['1-2', '0-1'], ['0-1', '0'], ['0, last set F', '0, last set F']]), r.slice(0, 3));
  await h.page.evaluate(() => { location.hash = '#me'; }); await h.page.waitForTimeout(400);
  check('Me has the strictness row with Push on', await h.page.evaluate(() => document.querySelector('[data-set=strict] .on')?.dataset.v === 'push'));
  check('deload week keeps its own reps in reserve', await h.ev('(() => { settings.deloadW = [planFor(today0()).week]; applyMode(); const v = dayRows(week, day)[0].rir; settings.deloadW = []; return v; })()') === '3–4');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
