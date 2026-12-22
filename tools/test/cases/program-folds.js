// D22 = DP1 (Kyle 16 Dec + 18 Dec): Program days fold (today open), no trend line, web table has more columns.
// Phone part changed on purpose: BS74R1 = A (Kyle 18 Dec 22:36) makes the phone Program a deck of day cards.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2027-01-06T09:00:00', hash: '#plan/program' });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(700);
  const st = () => h.page.evaluate(() => [...document.querySelectorAll('.pgday')].map(d => (d.classList.contains('shut') ? 0 : 1) + (d.querySelector('.pgst') || {}).textContent));
  // BS74R1 = A (Kyle 18 Dec): on the phone, Program is a deck of day cards. The D22 folding table stays on the PC (below).
  const dk = await h.page.evaluate(() => ({ n: document.querySelectorAll('.dkc').length, t: document.querySelector('.dkc.today')?.innerText || '', old: document.querySelectorAll('.pgday').length, edit: !!document.querySelector('[data-act=pled]') }));
  check('phone shows one day card per training day', dk.n >= 3 && dk.old === 0, dk);
  check('today\'s card is marked today', /today/i.test(dk.t), dk.t.slice(0, 60));
  check('Edit plan stays on the phone', dk.edit);
  check('no trend chart', await h.page.evaluate(() => !document.querySelector('.dkc svg polyline, .dkc .trend')));
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const wb = await h.page.evaluate(() => ({ heads: [...document.querySelectorAll('.pgday:not(.shut) th')].slice(0, 9).map(e => e.textContent), tools: getComputedStyle(document.querySelector('.pgtools')).display }));
  check('web shows Muscles, Rest and Best estimated max columns', ['Muscles', 'Rest', 'Best estimated max', 'Next target'].every(t => wb.heads.includes(t)), wb);
  await h.page.evaluate(() => document.querySelector('[data-pgall="open"]').click()); await h.page.waitForTimeout(200);
  check('Open all opens every day', (await st()).every(x => x[0] === '1'));
  await h.page.evaluate(() => document.querySelector('[data-pgall="today"]').click()); await h.page.waitForTimeout(200);
  check('Open today only leaves one day open', (await st()).filter(x => x[0] === '1').length === 1);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
