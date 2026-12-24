/* U15 (24 Dec): two taps on a saved set's tick within 450 ms (a pocket, a bounce) show Clear and keep the set; a later tap clears it. */
const { open, check, logSet } = require('../lib.js');
(async () => {
  const h = await open({ token: true, hash: '#train', now: '2026-12-14T09:00:00' }); await h.page.waitForTimeout(400);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(1600);
  const tap = n => h.page.evaluate(([i, n]) => { for (let k = 0; k < n; k++) document.querySelector(`.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`).click(); }, [i, n]), reps = () => h.ev(`rows[${i}].s[0].reps`), txt = () => h.page.textContent(`.card[data-i="${i}"] .set[data-k="0"] [data-a=save]`);
  await tap(2); await h.page.waitForTimeout(100);
  check('two taps at once keep the set and ask with Clear', await reps() === '8' && await txt() === 'Clear', [await reps(), await txt()]);
  await h.page.waitForTimeout(600); await tap(1); await h.page.waitForTimeout(900);
  check('a tap on Clear after that clears the set', await reps() === '', await reps());
  check('no page errors', !h.errs.length, h.errs); await h.browser.close();
})();
