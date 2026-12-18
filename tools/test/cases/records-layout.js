// Kyle 16 Dec 20:27 (F4 = A): with 300+ records the card keeps the 3 newest, then one row per exercise in muscle folds, with search.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#progress/strength', now: '2027-02-15T10:00:00', mut: D => {
    // 9 weeks of rising loads on every planned row, so each exercise sets a record most weeks
    for (const v of D.log) { if (!v || !v[0] || v[0] === '0' || +v[0] > 9) continue; while (v.length < 34) v.push('');
      const w = +v[0], lo = parseInt(v[4]) || 8; v[7] = String(20 + 5 * w); v[8] = String(lo + 1); v[9] = '1'; v[10] = String(lo); v[11] = '1'; v[22] = '2'; } } });
  await h.page.waitForTimeout(1200);
  await h.page.click('[data-sttabs] button[data-v="records"]'); await h.page.waitForTimeout(300);   // D16: the Records card sits in the phone's Records tab
  const n = await h.ev('records().length'), ex = await h.ev('recByEx(records()).length');
  check('many records exist', n > 100, n);
  const s = await h.page.evaluate(() => { const c = document.querySelector('#reca'); return c && { newest: c.querySelectorAll(':scope > .plist button').length, rows: c.querySelectorAll('details.recgrp [data-q]').length, folds: c.querySelectorAll('details.recgrp').length, open: c.querySelectorAll('details.recgrp[open]').length }; });
  check('card shows the 3 newest, not every record', s && s.newest === 3, s);
  check('one row per exercise, inside closed muscle folds', s && s.rows === ex && s.folds >= 3 && s.open === 0, [s, ex]);
  await h.page.fill('#reca .recq', 'curl'); await h.page.waitForTimeout(200);
  const f = await h.page.evaluate(() => { const c = document.querySelector('#reca'); const vis = [...c.querySelectorAll('details.recgrp [data-q]')].filter(b => !b.hidden); return { vis: vis.length, all: vis.every(b => b.dataset.q.includes('curl')), open: [...c.querySelectorAll('details.recgrp')].filter(d => d.open).every(d => !d.hidden), txt: c.querySelector('.recn').textContent }; });
  check('search keeps only matching exercises and opens their folds', f.vis > 0 && f.all && f.open && /found/.test(f.txt), f);
  await h.page.fill('#reca .recq', ''); await h.page.waitForTimeout(200);
  const back = await h.page.evaluate(() => [...document.querySelectorAll('#reca [data-q]')].every(b => !b.hidden) && !document.querySelector('#reca .recn').textContent);
  check('clearing the search shows every row again', back);
  await h.page.evaluate(() => { const d = document.querySelector('#reca details.recgrp'); d.open = true; d.querySelector('[data-hist]').click(); }); await h.page.waitForTimeout(500);
  check('tapping a row opens its history', await h.page.evaluate(() => !!document.querySelector('#history.on')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
