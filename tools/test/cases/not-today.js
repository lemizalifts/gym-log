/* BS72 (1.144.0): "Not today" on the coach line with one reason, saved to the flag cell (Log col S). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', Array.from({ length: +r[3] || 3 }, () => ['10', '2']))); };
(async () => {
  const h = await open({ now: '2026-12-21T12:00:00', hash: '#train', token: true, mut });
  await h.ev('week = planFor(today0()).week; day = planFor(today0()).code; curEx = 0; render()'); await h.page.waitForTimeout(300);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'), card = `.card[data-i="${i}"]`;
  check('coach line has Not today', await h.page.evaluate(c => !!document.querySelector(c + ' .coach [data-a=nt]'), card));
  await h.page.evaluate(c => document.querySelector(c + ' [data-a=nt]').click(), card); await h.page.waitForTimeout(200);
  check('four reasons show', await h.page.evaluate(c => document.querySelectorAll(c + ' .ntline [data-a=ntv]').length === 4, card));
  const n0 = h.writes.length;
  await h.page.evaluate(c => document.querySelector(c + ' [data-a=ntv][data-v=heavy]').click(), card); await h.page.waitForTimeout(900);
  check('saved as NT:heavy in the flag', /\bNT:heavy\b/.test(await h.ev(`rows[${i}].flag`)));
  check('written to Log col S', h.writes.slice(n0).some(w => /Log!S\d+/.test(w) && /NT:heavy/.test(w)), h.writes.slice(n0).map(w => w.slice(0, 140)));
  check('the line says it is noted, with Undo', await h.page.evaluate(c => /Not today: too heavy/.test(document.querySelector(c + ' .ntline').innerText), card));
  await h.page.evaluate(c => document.querySelector(c + ' .ntline [data-a=ntv]').click(), card); await h.page.waitForTimeout(500);
  check('Undo takes it back', !/NT:/.test(await h.ev(`rows[${i}].flag`)));
  check('pain gives no advice text', await h.ev('ntLine({ flag: "NT:pain", s: [] })').then(t => !/doctor|physio|medical|see a/i.test(t)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
