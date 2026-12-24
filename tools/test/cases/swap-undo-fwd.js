/* Kyle 21 Dec (Feedback row 5, W2 D1 Pendulum squat): after a swap, then "Back to" the planned exercise, the question
   "Use X in the later weeks too?" stayed on the card. It must go when the swap is undone. */
const { open, check, moreAll } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', now: '2026-12-16T09:00:00' }); await h.page.waitForTimeout(600);
  const sel = '#deck .card.cur select[data-a=swap], #deck .card[data-i] select[data-a=swap]';
  const alt = await h.page.evaluate(s => { const o = [...document.querySelector(s).options].find(o => o.value && !o.value.startsWith('__')); return o && o.value; }, sel);
  await moreAll(h); await h.page.selectOption(sel, alt); await h.page.waitForTimeout(900);
  check('a swap asks about the later weeks', await h.page.evaluate(() => !!document.querySelector('#deck .fwdbar:not(.done)')), alt);
  await moreAll(h); await h.page.selectOption(sel, '__undo'); await h.page.waitForTimeout(900);
  check('undoing the swap removes the question', await h.page.evaluate(() => !document.querySelector('#deck .fwdbar:not(.done)')));
  check('no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
