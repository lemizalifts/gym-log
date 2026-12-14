const { open, check } = require('../lib.js');
const day = n => { const d = new Date(2026, 11, 14 + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
// "now" = Mon 21 Dec 2026 (week 2, D1 = lower session)
const run = async (cardio, settings, hash) => { const h = await open({ now: '2026-12-21T09:00:00', hash: hash || '#plan/cardio', settings: Object.assign({ height: '180', age: '30', gender: 'male', weight: '80', days: 4, mins: 60, activity: 'desk', goals: ['muscle'] }, settings || {}),
    mut: D => { D.cardio = cardio; const r = D.targets.find(v => v[0] && v[0].startsWith('Start bodyweight')); if (r) r[1] = '80'; } });
  const o = await h.ev(`({ np: nutriPlan(), note: cardioNote(), kd: cardioKcalDay(80) })`);
  o.page = await h.page.evaluate(() => (document.querySelector('#cdnote') || {}).innerText || '');
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(300);
  o.lines = await h.ev(`dayRows(week, day).map(x => [x.plain, cardioLegLine(x).replace(/<[^>]+>/g, " ").trim()])`); o.errs = h.errs; o.h = h; return o; };
(async () => {
  let a = await run([]); const base = a.np.maint; check('no cardio: no note, no line, maintenance as before', !a.note && !a.kd && a.lines.every(l => !l[1]) && a.np.cardio === 0, base); await a.h.browser.close();
  a = await run([[day(1), 'Bike', '40', 'easy'], [day(3), 'Incline walk', '50', 'easy'], [day(5), 'Bike', '30', 'mod']]);
  check('120 min: note says no detectable cost', /^120 min.*no detectable cost/.test(a.note) && a.page === a.note, a.note);
  const exp = Math.round((40 * 3 + 50 * 3 + 30 * 5) * 80 / 60 / 28); check('energy: 28-day mean added to maintenance', a.np.cardio === exp && Math.abs(a.np.maint - (base + exp)) <= 1, [a.np.cardio, exp, a.np.maint, base]);
  check('easy bike 6 days ago: no leg line', a.lines.every(l => !l[1])); await a.h.browser.close();
  a = await run([[day(1), 'Run', '60', 'mod'], [day(3), 'Bike', '60', 'easy'], [day(6), 'Run', '45', 'hard']]);
  check('165 min with running: over the cap, cut cardio first, running costs more', /^165 min.*cut cardio before lifting\. Running costs more/.test(a.note), a.note);
  const leg = a.lines.filter(l => l[1]); check('run yesterday: line on leg lifts only', leg.length >= 3 && leg.every(l => /Run yesterday/.test(l[1])) && !a.lines.find(l => /lateral raise|calf/i.test(l[0]))[1], a.lines.map(l => [l[0], !!l[1]]));
  await a.h.page.evaluate(() => { location.hash = '#train'; }); await a.h.ev('curEx = 0; render()'); await a.h.page.waitForTimeout(300); await a.h.browser.close();
  a = await run([[day(1), 'Run', '60', 'mod'], [day(3), 'Bike', '60', 'easy'], [day(5), 'Run', '45', 'hard']], { goals: ['cardio', 'muscle'] });
  check('cardio goal: no cap', /Cardio is one of your goals/.test(a.note) && !/cut cardio/.test(a.note), a.note); check('hard run 2 days ago: no leg line', a.lines.every(l => !l[1])); await a.h.browser.close();
  a = await run([[day(-30), 'Bike', '90', 'hard']]); check('cardio older than 28 days: ignored', !a.note && a.np.cardio === 0); check('no errors', !a.errs.length, a.errs.slice(0, 3)); await a.h.browser.close();
})();
