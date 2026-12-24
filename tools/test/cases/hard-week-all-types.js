// Rules C6 and X26 (Rulebook check 24 Dec, #541): at most 2 Hard sessions a week across all training types, 2 calendar days apart.
// The general cardio plan gives way: Conditioning, Sport and Hybrid keep their Hard session, and the cardio plan gives an easy
// session of the same day instead. No session disappears. A person with only the cardio plan gets the same week as before.
const { open, check } = require('../lib.js');
const wait = h => h.page.waitForFunction(() => window.GN_TT && !/Loading…/.test(document.querySelector('#view')?.innerText || ''), null, { timeout: 8000 }).catch(() => {});
const OLD = [['2026-12-05', 'Other', 60, 'hard', 'Football', '', '18:00']];   // a Hard session last month: not new to Hard work
const GRIND = { ttGrind: { set: 1, days: 3, mins: 30, eq: [], pull: '0', start: '2026-11-16' } };   // week 6: the third session is a Hard ladder
// Better cardio at its top level with Hard sessions on (the ladder takes months to get there; only the level is set here)
// TOP: the same level with Hard not started yet, so "before" and "after" plan the same minutes. NOLEGS: no heavy-leg day this week.
const TOP = on => `{ const cp0 = window.__cp0 = window.__cp0 || cardioPlan; cardioPlan = () => { const c = cp0(); return c && Object.assign(c, { lvl: c.P.b, hardOn: ${on}, hardN: ${on} ? c.P.hard : 0 }); }; }`, HARD_ON = TOP(true);
const NOLEGS = `(() => { for (let k = -14; k < 14; k++) { const p = planFor(addD(new Date(2026, 11, 21), k)); if (p && p.code) dayRows(p.week, p.code).filter(legLift).forEach(x => x.sets = 0); } })()`;
const WEEK = `(() => { const cp = cardioPlan(), cd = cardioDays(cp).ds, tt = typeof ttApi !== "undefined" && ttApi ? ttApi.weekPlan() : [];
  return cd.map((d, k) => { const t = tt[k] || {}, hard = [];
    if (d.planHard) hard.push("cardio"); (t.runs || []).forEach(r => { if (r.hard && !r.done) hard.push("run"); }); if (t.grind && t.grind.hard && !t.grind.done) hard.push("grind"); (t.goal || []).forEach(g => { if (g.hard) hard.push("goal"); });
    return { n: d.n, plan: d.plan || 0, hard, tt: (t.runs || []).length + (t.grind ? 1 : 0) + (t.goal || []).length }; }); })()`;
const rules = w => { const ks = w.flatMap((d, k) => d.hard.map(() => k)); return { n: ks.length, apart: ks.every((k, i) => !i || k - ks[i - 1] >= 2) }; };
const mk = (s, rows) => open({ now: '2026-12-21T09:00:00', hash: '#plan/week', token: true, settings: Object.assign({ goals: ['cardio'], styles: ['pump'], age: '30' }, s), mut: D => { D.cardio = rows; } });
(async () => {
  let h, w, r, solo;
  // CONTROL: only the cardio plan. The week is the same as before: 2 Hard cardio sessions, 2 days apart.
  h = await mk({}, OLD); await h.page.waitForTimeout(500); await h.ev(NOLEGS); await h.ev(HARD_ON); w = await h.ev(WEEK); r = rules(w);
  check('CONTROL Better cardio only: 2 Hard cardio sessions, 2 days apart', r.n === 2 && r.apart && w.every(d => d.hard.every(x => x === 'cardio')), w); solo = w.map(d => d.plan).join(); check('no errors (cardio only)', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  for (const [name, s] of [['Better cardio and Conditioning', Object.assign({ styles: ['pump', 'grind'] }, GRIND)], ['Better cardio and Sport', { goals: ['cardio', 'sport'] }]]) {
    h = await mk(s, OLD); await wait(h); await h.page.waitForTimeout(500); await h.ev(NOLEGS); await h.ev(TOP(false));
    const before = await h.ev(WEEK);   // the cardio plan has no Hard session yet: the sessions each type plans
    await h.ev(HARD_ON); await h.ev('render()'); await wait(h); await h.page.waitForTimeout(300);
    w = await h.ev(WEEK); r = rules(w);
    const own = w.filter(d => d.hard.some(x => x !== 'cardio')).length, ownBefore = before.filter(d => d.hard.length).length;
    check(`${name}: at most 2 Hard sessions in the week, all types together`, r.n <= 2, w.map(d => d.n + ':' + d.hard.join('+')));
    check(`${name}: two Hard sessions are at least 2 calendar days apart`, r.apart, w.map(d => d.n + ':' + d.hard.join('+')));
    check(`${name}: the type keeps its own Hard sessions`, ownBefore > 0 && own === ownBefore, { own, ownBefore });
    check(`${name}: no session disappears (same cardio days and minutes, same type sessions)`, w.map(d => (d.plan > 0) + '/' + d.tt).join() === before.map(d => (d.plan > 0) + '/' + d.tt).join() && w.reduce((a, d) => a + d.plan, 0) >= before.reduce((a, d) => a + d.plan, 0), { before, w });
    check(`${name}: Today and Plan read the same week`, await h.ev(`(() => { const t = cardioToday(), d = cardioDays(cardioPlan()).ds.find(x => x.now && x.plan); return !d === !t && (!t || t.hard === !!d.planHard); })()`), '');
    check(`${name}: each cardio session keeps the length it has in the cardio-only week (a Hard day given way to is easy, same minutes)`, w.map(d => d.plan).join() === solo, { solo, w: w.map(d => d.plan).join() });
    // no signal: tt.js could not load, so the type's Hard days are not known. The cardio plan plans no Hard session, and nothing breaks
    const off = await h.ev(`(() => { const t = ttApi; ttApi = null; ttFail = Date.now(); try { const ds = cardioDays(cardioPlan()).ds; return { hard: ds.filter(d => d.planHard).length, mins: ds.map(d => d.plan || 0).join() }; } finally { ttApi = t; ttFail = 0; } })()`);
    check(`${name}, tt.js not loaded (no signal): no Hard cardio, same sessions and minutes`, off.hard === 0 && off.mins === solo, off);
    await h.ev('render(); render()'); await h.page.waitForTimeout(200);   // a fast double tap draws the page twice: the same week
    check(`${name}: two redraws at once give the same week`, JSON.stringify(await h.ev(WEEK)) === JSON.stringify(w), '');
    check(`no errors (${name})`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
})();
