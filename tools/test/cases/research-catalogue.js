const { open, check } = require('../lib.js');
// 1.132.0: every exercise from the Equipment and Exercises Encyclopedia is in the catalogue, with no name twice, and search finds other names.
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  const cat = await h.page.evaluate(() => window.GN_EXERCISES);
  check('catalogue holds 1,000+ exercises', cat.length >= 1000, cat.length);
  const low = cat.map(e => e[0].toLowerCase()), dup = low.filter((n, i) => low.indexOf(n) !== i);
  check('no exercise name twice', !dup.length, dup.slice(0, 5));
  const own = new Set(low), clash = cat.flatMap(e => String(e[3] || '').split(' · ').filter(a => a && own.has(a.toLowerCase()) && a.toLowerCase() !== e[0].toLowerCase()));
  check('no other name is also an exercise name', !clash.length, clash.slice(0, 5));
  const codes = new Set(["cu","cm","qv","qr","hm","ad","gl","ca","fd","sd","rd","la","ub","tr","bi","tl","tm","fa","ab","lb","nk","hf","sh","so"]);
  const badc = cat.filter(e => String(e[1]).split(' ').some(t => t && !codes.has(t.split(':')[0])));
  check('every credit uses app muscle codes', !badc.length, badc.slice(0, 3));
  await h.ev('openPicker("add")'); await h.page.waitForTimeout(300);
  const names = () => h.page.evaluate(() => [...document.querySelectorAll('#plist [data-pick]')].map(b => b.dataset.pick));
  const all = await names(); check('Add exercise lists the full catalogue', all.length >= 1000, all.length);
  const type = async q => { await h.page.evaluate(v => { const i = document.querySelector('#picker input[type=search], #picker input'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, q); await h.page.waitForTimeout(150); return names(); };
  // Kyle 17 Dec 18:25: search reads the exercise name only; other names (aliases) no longer bring up a lift
  check('search reads the name only: "belt dip" does not find Weighted chest dip, "chest dip" does', !(await type('belt dip')).includes('Weighted chest dip') && (await type('chest dip')).includes('Weighted chest dip'));
  check('"trx row" and "suspension trainer row" find no Ring row; "ring row" does', !(await type('trx row')).includes('Ring row') && !(await type('suspension trainer row')).includes('Ring row') && (await type('ring row')).includes('Ring row'));
  check('old names still there: Barbell bench press', (await type('barbell bench press')).includes('Barbell bench press'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
