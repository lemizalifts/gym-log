/* Kyle 19 Dec 14:52: Me > Patch Notes has a small "Summary" button that shows a few grouped lines instead of every note. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#me' });
  await h.page.waitForTimeout(600);
  await h.page.evaluate(() => { const d = document.querySelector('details[data-ms=patch]'); if (d) d.open = true; });
  await h.page.waitForTimeout(300);
  const a = await h.page.evaluate(() => ({ btn: document.querySelector('[data-act=pnshort]')?.textContent, items: document.querySelectorAll('.pnotes .pnday li').length }));
  check('Patch Notes has the Summary button', a.btn === 'Summary', a);
  await h.page.evaluate(() => document.querySelector('[data-act=pnshort]').click()); await h.page.waitForTimeout(1900);
  const b = await h.page.evaluate(() => ({ btn: document.querySelector('[data-act=pnshort]')?.textContent, sum: document.querySelectorAll('.pnsum li').length, days: document.querySelectorAll('.pnday').length }));
  check('the short version shows 7 lines or fewer, and no day lists', b.sum >= 3 && b.sum <= 7 && b.days === 0, b);
  check('the short version is under a quarter of the notes', b.sum * 4 <= a.items, [b.sum, a.items]);
  const sub = await h.page.evaluate(() => document.querySelector('[data-ms=patch] > summary .sub')?.textContent);
  check('the line under the title says how many summary notes show', sub === b.sum + ' summary notes', sub);
  check('the button then offers all the notes', /^Show all \d+ notes$/.test(b.btn), b.btn);
  await h.page.evaluate(() => document.querySelector('[data-act=pnshort]').click()); await h.page.waitForTimeout(1900);
  const c = await h.page.evaluate(() => document.querySelectorAll('.pnotes .pnday li').length);
  check('tapping again shows every note', c === a.items, c);
  const sub2 = await h.page.evaluate(() => document.querySelector('[data-ms=patch] > summary .sub')?.textContent);
  check('the line under the title goes back from the summary count', !/summary/.test(sub2), sub2);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
