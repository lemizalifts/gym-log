// D23 = DE3 (Kyle 16 Dec, app and web): one page per exercise, opened from the history sheet.
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3) fill(r, String(60 + w * 2.5), [['10', '2'], ['9', '1'], ['8', '1']]); }); };
(async () => { const h = await open({ now: '2027-01-06T09:00:00', hash: '#plan/program', token: true, mut });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(700);
  const n = await h.page.evaluate(() => (document.querySelector('.pgday:not(.shut) [data-hist]') || document.querySelector('.dkc.today [data-hist]') || document.querySelector('.dkc [data-hist]')).dataset.hist);
  await h.page.click(`.pgday:not(.shut) [data-hist="${n}"], .dkc [data-hist="${n}"] >> nth=0`); await h.page.waitForTimeout(400);
  check('history sheet offers the exercise page', await h.page.isVisible('#history .exopen'));
  await h.page.click('#history .exopen'); await h.page.waitForTimeout(600);
  const p = await h.page.evaluate(() => ({ hash: location.hash, name: (document.querySelector('.expage h2') || {}).textContent, kpis: document.querySelectorAll('.expage .exmain .kpi').length, chart: !!document.querySelector('.expage svg.expc'), hist: document.querySelectorAll('.expage table.t').length, sheet: document.getElementById('history').classList.contains('on') }));
  check('page opens at #plan/ex with the exercise name', p.hash === '#plan/ex' && p.name && p.name.length > 2, p);
  check('key numbers, chart, rep maxes and history show', p.kpis === 4 && p.chart && p.hist >= 2, p);
  check('the sheet closes', !p.sheet, p);
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(600);
  const w = await h.page.evaluate(() => { const a = document.querySelector('.expage .exmain').getBoundingClientRect(), b = document.querySelector('.expage .excol').getBoundingClientRect(); return { side: b.left > a.right - 2 && Math.abs(a.top - b.top) < 4 }; });
  check('web: main card left, the rest right', w.side, w);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
