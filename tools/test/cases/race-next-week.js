// Hybrid: next week is planned with the race countdown of next week, not of today (Training Types 2.6 W1).
const { open, check } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10);
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['iron'], ttIron: { set: 1 } } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0)');
  const runs = []; for (let n = 60; n > 0; n -= 3) runs.push([ago(n), 'Run', 60, 'easy', '', '', '07:00', '', '', '', '{"k":"Easy"}']);
  const week = (race, mon) => h.ev(`(() => { settings.age = "30"; settings.ttIron = { set: 1, start: "2026-08-31", longest: 90, days: 6, longDay: 5, run30: "yes", prev: { km: 5, s: 1500, d: "2026-12-01" }, race: { dist: "10k", d: "${race}" } }; D.cardio = ${JSON.stringify(runs)}; const w = ttApi.weekPlan(new Date(${mon})).flatMap(d => d.runs.filter(r => !r.done)); return { kinds: w.map(r => r.kind), max: Math.max(...w.map(r => r.min)), hard: w.filter(r => r.hard).length }; })()`);
  let p = await week('2027-01-06', '2027, 0, 4');
  check('race on Wednesday of next week: next week has no hard run and only short runs', !p.hard && p.max <= 30 && p.kinds.length > 0, p);
  p = await week('2027-01-06', '2026, 11, 28');
  check('CONTROL the week before that race still has its long run', p.max > 30, p);
  p = await week('2026-12-31', '2026, 11, 28');
  check('CONTROL race this week: race week from today', !p.hard && p.max <= 30, p);
  p = await week('2026-12-31', '2027, 0, 4');
  check('the week after a race on Thursday: easy runs of 35 minutes at most', !p.hard && p.max <= 35 && p.kinds.every(k => k === 'Easy'), p);
  p = await week('2027-02-14', '2027, 0, 4');
  check('CONTROL race in 6 weeks: hard runs next week', p.hard > 0, p);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
