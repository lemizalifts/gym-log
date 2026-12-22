/* prog.js (21 Dec): the Progress powerlifting section and review cards load from prog.js the first time Progress opens.
   The app start does not download it; Review keeps the Sunday review while it loads or when it cannot load; SBD then
   says it could not load; the next open after the line is back loads it. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today', now: '2026-12-20T19:00:00', csp: true }), p = h.page;
  await p.waitForTimeout(1500);
  const got = () => p.evaluate(() => performance.getEntriesByType('resource').filter(r => /prog\.js/.test(r.name)).length);
  check('the app start does not download prog.js', await got() === 0);
  let block = true; await p.route('**/prog.js*', r => block ? r.abort() : r.fallback());
  await p.evaluate(() => { location.hash = '#progress/review'; }); await p.waitForTimeout(1200);
  const txt = () => p.evaluate(() => document.querySelector('#view').innerText);
  check('Review keeps the Sunday review when prog.js cannot load', /Sunday review/.test(await txt()), (await txt()).slice(0, 80));
  check('no review cards without prog.js', await p.evaluate(() => !document.querySelector('#view [data-ri]')));
  await p.evaluate(() => { location.hash = '#progress/pl'; }); await p.waitForTimeout(1200);
  check('SBD says it could not load', /could not load/.test(await txt()), (await txt()).slice(0, 80));
  block = false; await p.evaluate(() => { location.hash = '#today'; }); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = '#progress/review'; }); await p.waitForTimeout(1500);
  check('the next open loads it: the review cards show', await p.evaluate(() => document.querySelectorAll('#view [data-ri]').length >= 5), (await txt()).slice(0, 120));
  await p.evaluate(() => { location.hash = '#progress/pl'; }); await p.waitForTimeout(800);
  check('SBD shows after the load', /Squat, bench, deadlift/.test(await txt()));
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
