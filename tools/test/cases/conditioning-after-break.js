// Conditioning: the plan after a break (Rulebook C5, C8; Training Types T16, T17). 84 days off is a restart; 14 and 28 days take one and two steps off.
const { open, check } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10);
const row = (n, x = {}) => [ago(n), 'Conditioning', 28, x.eff || 'mod', '', '', '07:00', '', '', '', JSON.stringify({ src: 'app', fmt: 'int', plan: 4, done: 4, wm: 15, st: [['pu', 20], ['sq', 20]], ...x })];
const wk = (from, to) => { const o = []; for (let n = from; n >= to; n -= 3) o.push(row(n)); return o; };
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['grind'], ttGrind: { set: 1 } } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0); setTab = true');
  const plan = async (g, cardio, set = {}) => h.ev(`(() => { Object.assign(settings, { age: "30", trMode: "grind" }, ${JSON.stringify(set)}); settings.ttGrind = Object.assign({ set: 1, days: 3, mins: 30, eq: [], pull: "0", start: "${ago(302)}" }, ${JSON.stringify(g)}); D.cardio = ${JSON.stringify(cardio)}; render();
    const w = ttApi.weekPlan(new Date(2027, 0, 5)).filter(d => d.grind && !d.grind.done).map(d => d.grind), txt = $("view").textContent, G = settings.ttGrind;
    return { n: w.length, max: Math.max(...w.map(x => x.min)), week: (txt.match(/Foundations, week \\d+ of \\d+|Week \\d+/) || [])[0], bench: /Benchmark:/.test(txt), hard: /Effort: Hard/.test(txt), lv: ttApi.grindLvl(), half: ttApi.session(1, 0).min, cap: ttApi.capReps("pu", 999, 1), saved: [G.start, G.ev, JSON.stringify(G.lv)] }; })()`);
  const LV = { ev: 25, lv: { r: 2, rest: 3, load: 0, sc: 0 }, mv: { pu: { d: ago(300), n: 40 } } };

  let p = await plan(LV, wk(300, 121));
  check('120 days off: Foundations week 1, 2 sessions next week, no benchmark', p.week === 'Foundations, week 1 of 4' && p.n === 2 && p.max <= 25 && !p.bench && !p.hard, p);
  check('120 days off: the first session is halved, like a new user', p.half === 13, p);
  check('120 days off: the old level is gone', p.lv.r === 0 && p.lv.rest === 0, p);
  check('120 days off: 50 push-ups at most, as for a new move', p.cap === 50, p);
  check('the saved start and level stay as they were', p.saved[0] === ago(302) && p.saved[1] === 25 && p.saved[2] === JSON.stringify(LV.lv), p);
  p = await plan({}, []);
  check('set up 10 months ago, never trained: week 1', p.week === 'Foundations, week 1 of 4' && p.n === 2 && !p.bench, p);
  p = await plan(LV, [...wk(300, 121), row(8), row(5)]);
  check('second week after the restart: still Foundations, no benchmark', p.week === 'Foundations, week 2 of 4' && p.n === 2 && !p.bench, p);
  check('second week after the restart: a session of the restart counts, so it is not halved again', p.half > 13, p);
  p = await plan(LV, [...wk(300, 130), ...wk(36, 1)], { age: '64' });
  check('5 weeks after a restart at 64: Foundations last 8 weeks', /^Foundations, week \d of 8/.test(p.week) && !p.bench, p);
  p = await plan(LV, [...wk(300, 130), ...wk(43, 1)]);
  check('CONTROL 6 weeks after a restart at 30: Foundations are over', /^Week [67]$/.test(p.week) && p.n === 3, p);

  const base = { start: ago(71), ev: 11, lv: { r: 1, rest: 3, load: 0, sc: 0 } };
  p = await plan(base, wk(70, 1));
  check('CONTROL no break: the level stays, 3 sessions', p.lv.rest === 3 && p.lv.r === 1 && p.n === 3, p);
  p = await plan({ ...base, ev: 8 }, wk(70, 18));
  check('18 days off: one step down, no benchmark in the first session', p.lv.rest === 2 && p.lv.r === 1 && !p.bench, p);
  p = await plan({ ...base, ev: 6 }, wk(70, 31));
  check('31 days off: two steps down', p.lv.rest === 1 && p.lv.r === 1 && !p.bench, p);
  p = await plan({ ...base, ev: 8 }, [...wk(70, 18), row(1)]);
  check('18 days off, then one session: the step stays off this week', p.lv.rest === 2, p);
  p = await plan({ ...base, ev: 6 }, [...wk(70, 38), row(6)]);
  check('the week after the return: the two steps stay off', p.lv.rest === 1 && p.saved[2] === JSON.stringify({ r: 1, rest: 1, load: 0, sc: 0 }), p);
  p = await plan({ ...base, ev: 10 }, wk(70, 10));
  check('CONTROL 10 days off: no step down', p.lv.rest === 3, p);
  const stale = await h.ev(`(() => { settings.sheetId = "x"; setTab = undefined; settings.ttGrind = { set: 1, days: 3, mins: 30, eq: [], pull: "0", start: "${ago(71)}", ev: 5, lv: { r: 1, rest: 3, load: 0, sc: 0 } }; D.cardio = ${JSON.stringify(wk(70, 38))}; const lv = ttApi.grindLvl(), kept = settings.ttGrind.ev; setTab = true; ttApi.grindLvl(); return { rest: lv.rest, kept, after: settings.ttGrind.ev }; })()`);
  check('a second device with an old copy saves no level before it has read the sheet', stale.kept === 5 && stale.after > 5, stale);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
