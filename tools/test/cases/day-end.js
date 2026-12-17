/* BS80 (1.144.0): the training day can end after midnight. Default stays midnight. */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-22T01:30:00', hash: '#today' });
  check('default: at 01:30 the day is the new day', await h.ev('isoDay(today0())') === '2026-12-22');
  await h.page.evaluate(() => { location.hash = '#me'; }); await h.page.waitForTimeout(400);
  check('setting row in Me with Midnight on', await h.page.evaluate(() => { const c = document.querySelector('[data-set=dayEnd]'); return !!c && c.querySelector('.on')?.dataset.v === ''; }));
  await h.browser.close();
  h = await open({ now: '2026-12-22T01:30:00', hash: '#today', settings: { dayEnd: '3' } });
  check('ends at 3 AM: at 01:30 the day is still the day before', await h.ev('isoDay(today0())') === '2026-12-21');
  check('Today shows the day before', /Mon 21 Dec|21 Dec/.test(await h.page.evaluate(() => document.querySelector('#top').innerText)), await h.page.evaluate(() => document.querySelector('#top').innerText.slice(0, 60)));
  await h.page.clock.fastForward('02:00:00');
  check('after 3 AM the new day starts', await h.ev('isoDay(today0())') === '2026-12-22');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
