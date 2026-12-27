/* A load typed wrong (600 for 60) in the last session, with pain 3 or more on that lift: the coach works from the session before,
   as it does with no pain. A pain mark turned the typo test off, so it offered 635 kg (pain 3) or 600 kg (pain 5). */
const { open, check } = require('../lib.js');
const EX = /Incline press machine/;
const coachAt = async wk => {   // week: [load, flag]
  const h = await open({ now: '2026-12-30T09:00:00', hash: '#today', mut: D => D.log.forEach(r => { const w = wk[r[0]]; if (!w || !EX.test(r[2] || '')) return;
    while (r.length < 48) r.push(''); r[7] = w[0]; r[18] = w[1] || ''; [0, 1, 2].forEach(k => { r[8 + 2 * k] = '10'; r[9 + 2 * k] = '2'; r[29 + k] = w[0]; }); }) });
  const c = JSON.parse(await h.ev(`JSON.stringify(Object.assign({}, coach(rows.find(x => /Incline press machine/.test(x.name) && x.week === ${Math.max(...Object.keys(wk)) + 1})), { tr: 0 }))`));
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
})();
