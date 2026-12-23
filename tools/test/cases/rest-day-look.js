// D13 (Kyle 18 Dec): a rest day changes only the background (dots, warm wash); default theme only.
// Kyle 20 Dec: the soft shadows and blue-grey dots were dropped, so the cards keep the hard 4px shadow (deliberate spec change).
const { open, check } = require('../lib.js');
const st = h => h.page.evaluate(() => { const H = document.documentElement, c = document.querySelector('#view .card'); return { rest: H.classList.contains('restday'), sh: c ? getComputedStyle(c).boxShadow : '', bg: getComputedStyle(document.body).backgroundImage }; });
(async () => { const h = await open({ now: '2027-01-10T10:00:00', hash: '#today' });
  let s = await st(h); check('Sunday rest day sets the rest-day class', s.rest, s);
  check('rest day: cards keep the hard 4px shadow', /4px 4px 0/.test(s.sh) && !/18px/.test(s.sh), s.sh);
  check('rest day: dot and wash background', /radial-gradient/.test(s.bg) && /linear-gradient/.test(s.bg), s.bg.slice(0, 80));
  // today-hunt (22 Dec): › stops at today, so the training day next to this Sunday is the Saturday before it
  await h.page.evaluate(() => document.querySelector('[data-act=dprev]').click()); await h.page.waitForTimeout(500);
  s = await st(h); check('Saturday training day: no rest-day class, hard shadow back', !s.rest && /4px 4px 0/.test(s.sh), s);
  await h.page.evaluate(() => document.querySelector('[data-act=dnext]').click()); await h.page.waitForTimeout(500);
  await h.page.evaluate(() => location.hash = '#plan'); await h.page.waitForTimeout(600);
  s = await st(h); check('other tabs keep the normal look', !s.rest, s);
  await h.page.evaluate(() => location.hash = '#today'); await h.page.waitForTimeout(600);
  await h.page.evaluate(() => { document.documentElement.dataset.skin = 'sugar'; }); await h.page.waitForTimeout(100);
  s = await st(h); check('another theme keeps its own look', !/18px/.test(s.sh) && !/radial-gradient/.test(s.bg), s);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
