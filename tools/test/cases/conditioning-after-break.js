// Conditioning: the plan after a break (Rulebook C5, C8; Training Types T16, T17). 84 days off is a restart; 14 and 28 days take one and two steps off.
const { open, check } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10);
const row = (n, x = {}) => [ago(n), 'Conditioning', 28, x.eff || 'mod', '', '', '07:00', '', '', '', JSON.stringify({ src: 'app', fmt: 'int', plan: 4, done: 4, wm: 15, st: [['pu', 20], ['sq', 20]], ...x })];
const wk = (from, to) => { const o = []; for (let n = from; n >= to; n -= 3) o.push(row(n)); return o; };
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#train', token: true, settings: { styles: ['grind'], ttGrind: { set: 1 } } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0); setTab = true');
  const plan = async (g, cardio, set = {}) => h.ev(`(() => { Object.assign(settings, { age: "30", trMode: "grind" }, ${JSON.stringify(set)}); settings.ttGrind = Object.assign({ set: 1, days: 3, mins: 30, eq: [], pull: "0", start: "${ago(302)}" }, ${JSON.stringify(g)}); D.cardio = ${JSON.stringify(cardio)}; D.cdAt = Date.now(); render();
    const w = ttApi.weekPlan(new Date(2027, 0, 5)).filter(d => d.grind && !d.grind.done).map(d => d.grind), txt = $("view").textContent, G = settings.ttGrind;
    return { n: w.length, max: Math.max(...w.map(x => x.min)), week: (txt.match(/Foundations, week \\d+ of \\d+|Week \\d+/) || [])[0], bench: /Benchmark:/.test(txt), hard: /Effort: Hard/.test(txt), lv: ttApi.grindLvl(), half: ttApi.session(1, 0).min, cap: ttApi.capReps("pu", 999, 1), saved: [G.start, G.ev, JSON.stringify(G.lv)], bk: G.bk }; })()`);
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
  check('the week after the return: the two steps stay off, the saved level does not go down', p.lv.rest === 1 && p.saved[2] === JSON.stringify(base.lv), p);
  p = await plan({ ...base, ev: 10 }, wk(70, 10));
  check('CONTROL 10 days off: no step down', p.lv.rest === 3, p);
  p = await plan({ ...base, ev: 6 }, [...wk(70, 38), ...wk(13, 1)]);
  check('after the return the level goes on in its own field, the old one stays', p.bk && p.bk.ev === 10 && p.saved[1] === 6 && p.saved[2] === JSON.stringify(base.lv), p);

  // faults found in the review of PR 795
  const J = JSON.stringify, G0 = { set: 1, days: 3, mins: 30, eq: [], pull: '0' };
  const hist = [...wk(70, 38), row(6)], phone = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, ...base, ev: 6 })}; D.cardio = ${J(wk(70, 38))}; D.cdAt = +new Date("${ago(35)}"); render(); const ev = settings.ttGrind.ev, bk = settings.ttGrind.bk; D.cardio = ${J(hist)}; D.cdAt = Date.now(); return { ev, bk, lv: ttApi.grindLvl() }; })()`);
  check('a phone with an old Cardio copy saves nothing, so the two steps down are not lost', phone.ev === 6 && !phone.bk && phone.lv.rest === 1, phone);
  const kit = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, start: ago(302), ev: 5, lv: { r: 1, rest: 1, load: 0, sc: 0 }, nojump: true })}; D.cardio = ${J([...wk(300, 260), ...wk(240, 1)])}; D.cdAt = Date.now(); const a = ttApi.grindLvl(); Object.assign(settings.ttGrind, { nojump: false, eq: ["bb", "db", "mach"] }); return [a, ttApi.grindLvl()]; })()`);
  check('other equipment after an old break does not change the level the same day', J(kit[0]) === J(kit[1]), kit);
  const unread = await h.ev(`[undefined, []].map(c => { settings.ttGrind = ${J({ ...G0, start: ago(302), ev: 40, lv: { r: 2, rest: 1, load: 0, sc: 0 } })}; D.cardio = c; delete D.cdAt; render(); return [($("view").textContent.match(/Foundations, week \\d+ of \\d+|Week \\d+/) || [])[0], ttApi.grindLvl().r, settings.ttGrind.ev]; })`);
  check('Cardio not read, or the read failed: no restart and nothing saved', unread.every(u => /^Week 4\d/.test(u[0]) && u[1] === 2 && u[2] === 40), unread);
  p = await plan({ ...base, ev: 11 }, [...wk(70, 1), row(-200)]);
  check('a row with a date far ahead does not restart the plan', p.week === 'Week 11' && p.lv.rest === 3, p);
  const hard = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, start: ago(99), ev: 14 })}; const f = c => { D.cardio = c; D.cdAt = Date.now(); return ttApi.session(15, 2).hard; }; return [f(${J(wk(98, 1))}), f(${J(wk(98, 18))})]; })()`);
  check('week 15 has a Hard session, but not in the week of a return', hard[0] === true && !hard[1], hard);
  const n = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, start: ago(1100), eq: ['db', 'mach'] })}; D.cardio = ${J([...wk(1098, 900), ...wk(880, 1)])}; D.cdAt = Date.now(); ttApi.grindLvl(); const bk = settings.ttGrind.bk; return [!!bk, bk && bk.ev]; })()`);
  check('a 3-year log with one break: the weeks are worked out once and saved', n[0] && n[1] >= 155, n);
  const old = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, start: ago(302), ev: 34, lv: { r: 4, rest: 3, load: 0, sc: 0 } })}; D.cardio = ${J(wk(300, 3))}; D.cdAt = +new Date("${ago(9)}"); const a = ttApi.grindLvl(), ev = settings.ttGrind.ev; settings.ttGrind.eq = ["bb", "db", "mach"]; return [a, ttApi.grindLvl(), ev]; })()`);
  check('no break and Cardio not read this week: new equipment does not raise the load of past weeks', J(old[0]) === J(old[1]) && old[2] > 34, old);
  const first = await h.ev(`(() => { settings.ttGrind = ${J({ ...G0, start: ago(302), ev: 42, lv: { r: 4, rest: 3, load: 1, sc: 0 }, eq: ['bb', 'db', 'mach'] })}; D.cardio = ${J([...wk(300, 270), ...wk(180, 1)])}; D.cdAt = Date.now(); return [ttApi.grindLvl().load, settings.ttGrind.bk]; })()`);
  check('first draw after the update, long after a restart: the load does not go above the saved one', first[0] === 1 && first[1].lv.load === 1, first);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
