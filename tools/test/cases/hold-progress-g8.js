// Rulebook G8 (check of 24 Dec, 1.298.0): with Hold progress on, no target goes up and no test is due. The lifting targets
// already held; the skill ladders, the skill test day and the cardio plan did not. Each check failed on main unless it says CONTROL.
const { open, check } = require('../lib.js');
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const add = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const cardio = (start, weeks) => { const out = []; weeks.forEach((w, k) => w.forEach(([o, t, m, e]) => out.push([add(start, k * 7 + o), t, String(m), e, '', '', '07:30']))); return out; };
(async () => {
  // ---------- Calisthenics: ladder and skill test ----------
  let h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, settings: { styles: ['pump', 'body'], trMode: 'body',
    ttBody: { set: 1, skills: ['pull'], eq: ['bar'], st: { pull: { i: 4, since: '2026-11-01', start: '2026-11-01', own: 3 } }, lg: {} } } });
  await wait(h); await h.page.waitForTimeout(300);
  const L = JSON.parse(await h.ev(`JSON.stringify((() => { const T = ttApi, s = (i, since) => ({ i, since, own: i - 1 }), e = (d, i, reps) => ({ d, i, s: reps.map(r => [r, "", "1", "", ""]) });
    const ok = [e("2026-12-15", 4, [8, 8, 8]), e("2026-12-18", 4, [8, 8, 8])], low = [e("2026-12-15", 4, [2, 2, 1]), e("2026-12-18", 4, [3, 2, 2])], o30 = [e("2026-12-20", 4, [31])];
    const run = () => ({ pass: T.ladderMove("pull", s(4, "2026-11-30"), ok, "2026-12-21"), over30: T.ladderMove("push", s(4, "2026-12-20"), o30, "2026-12-21"),
      down: T.ladderMove("pull", s(4, "2026-11-30"), low, "2026-12-21"), test: (render(), document.querySelectorAll(".tt-sk.test").length) });
    const off = run(); settings.hold = "2026-12-20"; const on = run(); settings.hold = ""; settings.holdLog = [["2026-12-20", "2026-12-21"]]; const after = run();
    return { off, on, after }; })())`));
  check('CONTROL Hold off: the ladder moves up (2 passed sessions, over 30 reps), down, and the skill test is due', L.off.pass === 'up' && L.off.over30 === 'up' && L.off.down === 'down' && L.off.test === 1, L.off);
  check('Hold on: a skill ladder does not move up (2 passed sessions or over 30 reps)', L.on.pass === '' && L.on.over30 === '', L.on);
  check('Hold on: a skill ladder may still move down', L.on.down === 'down', L.on);
  check('Hold on: no skill test day', L.on.test === 0, L.on);
  check('Hold off again: the ladder moves up and the test is due as before', L.after.pass === 'up' && L.after.over30 === 'up' && L.after.test === 1, L.after);
  check('no errors on Calisthenics', !h.errs.length, h.errs.slice(0, 2));
  await h.browser.close();

  // ---------- Cardio plan ----------
  const fit = [[[1, 'Bike', 35, 'mod'], [4, 'Run', 30, 'mod']], [[1, 'Bike', 40, 'mod'], [3, 'Run', 30, 'mod']], [[0, 'Incline walk', 40, 'easy'], [2, 'Bike', 45, 'mod'], [5, 'Run', 30, 'mod']],
    [[1, 'Bike', 45, 'mod'], [4, 'Run', 35, 'mod']], [[1, 'Bike', 45, 'mod'], [3, 'Run', 40, 'mod'], [5, 'Rower', 20, 'mod']], [[0, 'Bike', 45, 'mod']]];
  const plans = async (goal, cplan, rows, holds) => { const h = await open({ now: '2027-01-27T18:00:00', hash: '#plan/cardio', settings: { goals: [goal, 'muscle'], age: '34', cplan }, mut: D => { D.cardio = rows; } });
    await h.page.waitForTimeout(400);
    const o = JSON.parse(await h.ev(`JSON.stringify(${JSON.stringify(holds)}.map(([hd, lg]) => { settings.hold = hd; settings.holdLog = lg; const c = cardioPlan(); render(); return { lvl: c.lvl, next: c.next, testIn: c.testIn, hardOn: !!c.hardOn, hardN: c.hardN, rows: [...document.querySelectorAll(".cpl-row")].map(e => e.textContent).filter(t => /^(Next week|Hard)/.test(t)).join(" | "), html: /Fitness test/i.test((document.querySelector(".cpl") || {}).textContent || "") }; }))`));
    o.errs = h.errs; await h.browser.close(); return o; };
  let c = await plans('fitness', { start: '2026-12-21', goal: 'fitness', novice: false }, cardio('2026-12-21', fit), [['', []], ['2027-01-26', []], ['2026-12-22', []], ['', [['2027-01-26', '2027-01-27']]], ['', [['2027-01-11', '2027-01-25']]]]);
  check('CONTROL Hold off: week 6 target 90, next week 105, fitness test in 1 week', c[0].lvl === 90 && c[0].next === 105 && c[0].testIn === 1 && c[0].html, c[0]);
  check('Hold on this week: the minutes stay at 90 next week and no fitness test is due', c[1].lvl === 90 && c[1].next === 90 && c[1].testIn == null && !c[1].html, c[1]);
  check('Hold on since week 1: the minutes stay at the week 1 number (60)', c[2].lvl === 60 && c[2].next === 60 && c[2].testIn == null, c[2]);
  check('Hold off again: the plan is as before and the test comes back at its normal date', JSON.stringify(c[3]) === JSON.stringify(c[0]), c[3]);
  check('the card says why: Hold on = "stays the same" and no "It goes up" or "They start"; Hold off = the old lines', /Hold progress is on: the target stays the same/.test(c[1].rows) && /no hard session is added/.test(c[1].rows) && !/goes up|They start/.test(c[1].rows) && !/Hold progress/.test(c[0].rows + c[4].rows), [c[0].rows, c[1].rows]);
  check('two weeks on Hold, now off: the minutes go on from the number of the hold (60), one step at a time', c[4].lvl === 60 && c[4].next === 75 && c[4].testIn === 1, c[4]);
  check('no errors on the cardio plan (Get fitter)', !c.errs.length, c.errs.slice(0, 2));
  const wk = [...Array(16)].map(() => [[0, 'Run', 60, 'mod'], [1, 'Bike', 60, 'mod'], [3, 'Run', 70, 'mod'], [5, 'Bike', 60, 'mod']]).concat([[[0, 'Run', 40, 'hard'], [1, 'Bike', 60, 'mod']]]);
  c = await plans('cardio', { start: '2026-10-05', goal: 'cardio', novice: false }, cardio('2026-10-05', wk), [['', []], ['2026-10-06', []], ['2027-01-26', []]]);
  check('CONTROL Hold off: Better cardio week 17 at 240 min with 2 hard sessions', c[0].lvl === 240 && c[0].hardOn && c[0].hardN === 2, c[0]);
  check('Hold on since week 1: no hard sessions are added and the minutes stay at 90', !c[1].hardOn && c[1].lvl === 90 && c[1].next === 90, c[1]);
  check('Hold on this week: the hard sessions already in the plan stay', c[2].hardOn && c[2].hardN === 2 && c[2].lvl === 240, c[2]);
  check('no errors on the cardio plan (Better cardio)', !c.errs.length, c.errs.slice(0, 2));

  // ---------- Conditioning: steps and benchmark ----------
  const grind = async (now, st) => { const log = []; for (let d = '2026-12-14'; d < now; d = add(d, 1)) if ([1, 3, 5].includes(new Date(d + 'T12:00:00').getDay())) log.push([d, 'Conditioning', '20', 'moderate', '', '', '07:30', '', '', '', JSON.stringify({ plan: 6, done: 6, wm: 10 })]);
    const h = await open({ now: now + 'T09:00:00', hash: '#train', token: true, settings: { age: '34', styles: ['pump', 'grind'], trMode: 'grind', ttGrind: { set: 1, start: '2026-12-14', days: 3, mins: 30, eq: ['db', 'kb'] }, ...st }, mut: D => { D.cardio = log; } });
    await wait(h); await h.page.waitForTimeout(300); const o = JSON.parse(await h.ev(`JSON.stringify({ lv: ttApi.grindLvl(), bench: !!document.querySelector(".tt-bench") })`)); o.n = o.lv.r + o.lv.rest + o.lv.load + o.lv.sc; o.errs = h.errs.slice(0, 2); await h.browser.close(); return o; };
  let g = await grind('2027-03-01', {}); check('CONTROL Hold off: Conditioning goes up each week and the benchmark is due', g.n >= 6 && g.bench, g);
  g = await grind('2027-03-01', { hold: '2027-01-04' }); check('Hold on since 4 Jan: Conditioning stays at the step before the hold, no benchmark', g.n <= 1 && !g.bench && !g.errs.length, g); const n0 = g.n;
  g = await grind('2027-03-02', { holdLog: [['2027-01-04', '2027-03-02']] }); check('Hold off again: the missed steps do not come back at once, and the benchmark is due', g.n === n0 && g.n <= 1 && g.bench, g);

  // ---------- Hybrid: runs and time trial ----------
  const iron = async (now, runs, race, st, ir) => { const h = await open({ now: now + 'T09:00:00', hash: '#train', token: true, settings: { age: '34', styles: ['pump', 'iron'], trMode: 'iron', ttIron: { set: 1, prio: 'run', days: 5, longDay: 6, run30: 'yes', start: '2026-12-14', race, ...ir }, ...st }, mut: D => { D.cardio = runs.map(([d, m]) => [d, 'Run', String(m), 'easy', '', '', '07:30']); } });
    await wait(h); await h.page.waitForTimeout(300); const o = JSON.parse(await h.ev(`JSON.stringify({ runs: ttApi.weekPlan().flatMap(d => d.runs.filter(r => !r.done).map(r => [r.kind, r.min, !!r.hard])), ask: /Run a time trial/.test(document.querySelector("#view").innerText) })`)); o.long = Math.max(0, ...o.runs.map(r => r[1])); o.sum = o.runs.reduce((a, r) => a + r[1], 0); o.tt = o.runs.some(r => r[0] === "Time trial"); o.errs = h.errs.slice(0, 2); await h.browser.close(); return o; };
  const ten = { dist: '10k', d: '2027-04-24', goal: 0 }, w2 = [['2027-03-09', 35], ['2027-03-11', 35], ['2027-03-13', 35]], wk2 = { longest: 40, start: '2027-03-08' };
  let r = await iron('2027-03-15', w2, ten, {}, wk2); check('CONTROL Hold off: Hybrid week 2 books a time trial and asks for one', r.tt && r.ask, r);
  r = await iron('2027-03-15', w2, ten, { hold: '2027-03-14' }, wk2); check('Hold on: no time trial is booked or asked for', !r.tt && !r.ask && r.runs.length > 0 && !r.errs.length, r);
  const four = [...Array(4)].flatMap((_, k) => [[add('2027-01-25', k * 7 + 1), 30], [add('2027-01-25', k * 7 + 3), 30], [add('2027-01-25', k * 7 + 5), 40]]), hm = { dist: 'half', d: '2027-04-24', goal: 0 };
  r = await iron('2027-02-22', four, hm, {}, {}); check('CONTROL Hold off: the runs get longer than the last 4 weeks (40 and 100 min)', r.long > 40 && r.sum > 100, r); const hard0 = r.runs.filter(x => x[2]).length;
  r = await iron('2027-02-22', four, hm, { hold: '2027-01-04' }, {}); check('Hold on: no run is longer and the week is not longer than the last 4 weeks', r.long <= 40 && r.sum <= 100 && r.runs.filter(x => x[2]).length <= hard0, r);
})();
