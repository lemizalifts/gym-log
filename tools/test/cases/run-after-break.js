// Hybrid: the runs after a break (Rulebook C5, C7, C8; Training Types 2.3 R3). No run is planned from what the person did before the break.
const { open, check } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10), run = (n, min, k = 'Easy', eff = 'easy') => [ago(n), 'Run', min, eff, '', '', '07:00', '', '', '', JSON.stringify({ k })];
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['iron'], ttIron: { set: 1 } } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0)');
  const plan = async (ir, cardio, set = {}) => { const v = await h.ev(`(() => { Object.assign(settings, { age: "30" }, ${JSON.stringify(set)}); settings.ttIron = Object.assign({ set: 1, days: 6, longDay: 5, run30: "yes" }, ${JSON.stringify(ir)}); D.cardio = ${JSON.stringify(cardio)}; return [new Date(2026, 11, 29), new Date(2027, 0, 5)].flatMap(d => ttApi.weekPlan(d).flatMap(d => d.runs.filter(r => !r.done))); })()`);
    return { pace: v.filter(r => r.kind === 'Race pace').length, max: Math.max(...v.map(r => r.min)), hard: v.filter(r => r.hard).length, walk: v.filter(r => r.walk).length, n: v.length }; };
  const mar = { race: { dist: 'mar', d: '2027-02-27' } }, OLD = { start: ago(120), longest: 90, ...mar }, wk = (from, to, min) => { const o = []; for (let n = from; n >= to; n -= 3) o.push(run(n, min)); return o; };

  let p = await plan(OLD, []);
  check('setup answer of 90 min, no run for 4 months: at most 25 min, no hard run, walk breaks', p.n >= 2 && p.max <= 25 && !p.hard && p.walk === p.n, p);
  p = await plan(OLD, wk(220, 118, 60));
  check('old runs and no run for 4 months: the same restart', p.n >= 2 && p.max <= 25 && !p.hard, p);
  p = await plan(OLD, [...wk(220, 118, 60), run(9, 25), run(5, 25), run(2, 25)]);
  check('9 days after a restart: no hard run in the first 4 weeks, longest run +10%', p.max <= 28 && !p.hard, p);
  p = await plan(OLD, [...wk(220, 118, 60), ...wk(9, 2, 25)], { age: "64" });
  check('9 days after a restart at 64: no hard run', !p.hard, p);
  p = await plan(OLD, [...wk(220, 130, 60), ...wk(31, 1, 25)], { age: "64" });
  check('31 days after a restart at 64: still no hard run (8 weeks)', !p.hard, p);
  p = await plan(OLD, [...wk(220, 130, 60), ...wk(31, 1, 25)]);
  check('CONTROL 31 days after a restart at 30: hard runs are back', p.hard > 0, p);

  p = await plan(OLD, wk(101, 29, 90));
  check('4 weeks off after runs of 90 min: half of the old length, no hard run', p.max <= 50 && !p.hard, p);
  p = await plan(OLD, wk(100, 18, 90));
  check('18 days off after runs of 90 min: a quarter shorter, the first run is not hard', p.max <= 75 && !p.hard, p);
  p = await plan(OLD, [...wk(100, 18, 90), run(1, 45)]);
  check('18 days off, then one run of 45 min: the old 90 min does not come back at once', p.max <= 75 && p.hard > 0, p);

  p = await plan(OLD, wk(100, 1, 80));
  check('CONTROL no break: 110% of the longest run, with hard runs', p.max === 88 && p.hard > 0 && !p.walk, p);
  p = await plan(OLD, wk(100, 10, 80));
  check('CONTROL 10 days off: no change', p.max === 88 && p.hard > 0, p);
  p = await plan({ start: ago(1), longest: 60, ...mar }, []);
  check('CONTROL new setup, longest run 60 min last month: the answer stands', p.max > 50 && p.max <= 66 && p.hard > 0, p);
  p = await plan({ start: ago(1), longest: '', ...mar }, []);
  check('new setup, no run last month: at most 25 min and no hard run', p.max <= 25 && !p.hard, p);
  p = await plan({ start: ago(16), longest: 10, ...mar }, []);
  check('setup answer of 10 min, 16 days ago, no run logged: the plan does not get longer', p.n >= 2 && p.max <= 11 && !p.hard, p);
  p = await plan(OLD, wk(130, 40, 60));
  check('40 days off: walk breaks, at most 25 min, no hard run', p.max <= 25 && !p.hard && p.walk === p.n, p);
  p = await plan({ start: ago(12), longest: '', prev: { km: 5, s: 1500, d: ago(12) }, ...mar }, wk(80, 24, 60));
  check('setup inside a break of 24 days does not hide it', p.max <= 50 && !p.hard, p);
  p = await plan({ start: ago(1), longest: 60, ...mar }, wk(200, 100, 60));
  check('CONTROL setup says a run of 60 min last month, the log is older: the answer stands, with no walk breaks', p.max > 50 && !p.walk, p);
  p = await plan({ start: ago(120), longest: 90, race: { dist: '10k', d: ago(-4) } }, wk(130, 36, 60));
  check('race in 4 days after 36 days off: no race pace run', p.n && !p.pace && !p.hard, p);
  p = await plan({ start: ago(120), longest: 90, race: { dist: '10k', d: ago(-4) } }, wk(130, 1, 60));
  check('CONTROL race in 4 days, no break: the race pace run stays', p.pace > 0, p);
  const text = async cardio => { await h.ev(`(() => { settings.trMode = "iron"; settings.ttIron.race = { dist: "10k", d: "${ago(-30)}" }; settings.ttIron.prev = null; D.cardio = ${JSON.stringify(cardio)}; render(); })()`); return h.ev('$("view").textContent'); };
  check('Train asks for no all-out time trial while hard runs wait', !/as fast as you can hold/.test(await text(wk(130, 40, 60))));
  check('CONTROL no break: Train offers the time trial', /as fast as you can hold/.test(await text(wk(130, 1, 60))));
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
