/* On a PC (desktop layout), saving a set must keep the exercise card on screen (Kyle 18 Dec: it vanished). */
const { open, check } = require('../lib.js');
const probe = () => { const d = document.getElementById('deck'); const c = d && d.querySelector('.card.cur'); return { cur: !!c, h: c ? Math.round(c.getBoundingClientRect().height) : 0 }; };
(async () => {
  const h = await open({ now: '2026-12-15T10:00:00', hash: '#train' });
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(1200);
  check('desktop layout is on', await h.page.evaluate(() => document.documentElement.classList.contains('dsk')));
  const a = await h.page.evaluate(probe);
  check('the current card shows before a save', a.cur && a.h > 100, a);
  await (await h.page.$$('[data-a=reps]'))[0].fill('6'); await (await h.page.$$('[data-a=rir][data-v="2"]'))[0].click();
  await (await h.page.$$('[data-a=save]'))[0].click(); await h.page.waitForTimeout(1000);
  const b = await h.page.evaluate(probe);
  check('the current card still shows after a save', b.cur && b.h > 100, b);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
