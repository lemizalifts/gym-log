// D19 = DVD (Kyle 18 Dec, phone yes, Continue aligned): the Sunday review as one compact card on Today, Continue full width at the bottom.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2027-01-10T10:00:00', hash: '#today', token: true });
  await h.page.setViewportSize({ width: 390, height: 844 });
  // #268 (21 Dec): the sets step shows only when the week has something to review, so give each week a suggestion
  await h.ev(`for (let w = 1; w < 25; w++) { D.review[w] = D.review[w] || []; D.review[w][colIdx(RV_SLOTS[0].sug)] = "ADD"; } render(); 1`); await h.page.waitForTimeout(700);
  const c = await h.page.evaluate(() => { const e = document.querySelector('.rvday'); if (!e) return null; const b = e.querySelector('.rvdgo').getBoundingClientRect(), r = e.getBoundingClientRect(), last = e.lastElementChild;
    return { steps: e.querySelectorAll('.rvdchips a').length, head: e.querySelector('.rvdh').textContent, full: b.width > r.width - 40, bottom: last.classList.contains('rvdgo'), href: e.querySelector('.rvdgo').getAttribute('href'), oldNudge: !!document.querySelector('.nudge.n-review') }; });
  check('Sunday: review card on Today with 6 steps', c && c.steps === 6 && /0 of 6 done/.test(c.head), c);
  check('Continue is full width and last in the card', c && c.full && c.bottom, c);
  check('the old one-line review nudge is gone', c && !c.oldNudge, c);
  await h.page.click('.rvday .rvdgo'); await h.page.waitForTimeout(500);
  check('Continue opens the first step', await h.page.evaluate(() => location.hash === '#progress/review'));
  await h.page.evaluate(() => { location.hash = '#today'; }); await h.page.waitForTimeout(500);
  check('an opened step counts as done', await h.page.evaluate(() => /1 of 6 done/.test(document.querySelector('.rvday .rvdh').textContent)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
