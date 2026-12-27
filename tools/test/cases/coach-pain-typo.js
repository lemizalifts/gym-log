/* A load typed wrong (600 for 60) in the last session, with pain 3 or more on that lift: the coach works from the session before,
   as it does with no pain. A pain mark turned the typo test off, so it offered 635 kg (pain 3) or 600 kg (pain 5). */
const { open, check } = require('../lib.js');
const EX = /Incline press machine/;
const coachAt = async (wk, ren) => {   // week: [load, flag, loads and reps of each set]; ren = the lift's new name
  const h = await open({ now: '2026-12-30T09:00:00', hash: '#today', mut: D => { if (ren) [D.log, D.prog].forEach(T => T.forEach(r => r && r.forEach((c, i) => { if (typeof c === 'string') r[i] = c.replace(EX, ren); }))); D.log.forEach(r => { const w = wk[r[0]]; if (!w || !(ren ? (r[2] || '').includes(ren) : EX.test(r[2] || ''))) return;
    while (r.length < 48) r.push(''); r[7] = w[0]; r[18] = w[1] || ''; [0, 1, 2].forEach(k => { const [L, n] = (w[2] || [])[k] || [w[0], '10']; r[8 + 2 * k] = n; r[9 + 2 * k] = '2'; r[29 + k] = L; }); }); } });
  const c = JSON.parse(await h.ev(`JSON.stringify(Object.assign({}, coach(rows.find(x => x.name.includes(${JSON.stringify(ren || 'Incline press machine')}) && x.week === ${Math.max(...Object.keys(wk)) + 1})), { tr: 0 }))`));
  c.errs = h.errs.slice(0, 2); await h.browser.close(); return c;
};
(async () => {
  let c = await coachAt({ 1: ['60'], 2: ['600', 'P3'] });
  check('60, then 600 with pain 3: the load stays 60 and the line says why', c.load === 60 && /^Hold .*looks like a typo/.test(c.why) && !c.errs.length, c);
  c = await coachAt({ 1: ['60'], 2: ['600', 'P5'] });
  check('60, then 600 with pain 5: 60, and the pain advice stays', c.load === 60 && /^Pain last time · hold, or use the first alternative.*looks like a typo/.test(c.why), c);
  c = await coachAt({ 1: ['60'], 2: ['62.5', 'P5'] });
  check('a normal step with pain 5 holds that load, as before', c.load === 62.5 && !c.typo && /^Pain/.test(c.why), c);
  c = await coachAt({ 1: ['100'], 2: ['50', 'P5'], 3: ['100', 'P5'] });
  check('back at 100 after one light day for pain is not a typo', c.load === 100 && !c.typo, c);
  c = await coachAt({ 1: ['10'], 2: ['70', 'P5'] }, 'Assisted dip machine');
  check('assisted, 10 kg help and then 70 kg with pain: never back to 10', c.load >= 60 && !c.typo, c);
  c = await coachAt({ 1: ['50'], 2: ['80', 'P5', [['80', '0'], ['30', '10'], ['30', '10']]] });
  check('a failed 80, then two sets at 30 with pain: never back to 50', c.load <= 32.5 && !c.typo, c);
  c = await coachAt({ 1: ['30'], 2: ['66', 'P10', [['66', '0'], ['66', '0'], ['66', '0']]] });
  check('every set failed, with pain: never harder than 30', c.load <= 30, c);
  for (const [what, first] of [['is empty', ''], ['has 0 reps', '0'], ['has 3 reps', '3']]) {
    c = await coachAt({ 1: ['60'], 2: ['600', 'P5', [['600', first], ['600', '3'], ['600', '3']]] });
    check(`60, then 600 with pain 5 where set 1 ${what}: 60 or less`, c.load <= 60 && c.load > 0, c);
  }
})();
