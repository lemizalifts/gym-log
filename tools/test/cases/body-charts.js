// D18 = DY1-DY6 (Kyle 16 Dec, phone and PC): Body charts (calendar, load vs HRV, sleep vs HRV, food vs target, tape change, goal band).
const { open, check } = require('../lib.js');
const mut = D => D.daily.forEach((r, i) => { if (i < 27) { while (r.length < 60) r.push(''); r[8] = (84.2 - i * 0.08 + (i % 3) * 0.2).toFixed(1); r[9] = (84.2 - i * 0.08).toFixed(2); r[10] = String(2000 + (i * 137) % 500); r[11] = String(140 + (i * 53) % 50); r[20] = String(56 + (i * 31) % 20); r[28] = String(6 + ((i * 7) % 25) / 10); } });
(async () => { const h = await open({ now: '2027-01-06T09:00:00', hash: '#progress/body', mut });
  await h.ev('for (let w = 1; w <= 4; w++) { D.review[w] = D.review[w] || []; for (let k = 0; k < 19; k++) D.review[w][24 + k] = String(4 + w); D.review[w][10] = String(60 + w); } render()'); await h.page.waitForTimeout(400);
  const t = await h.page.evaluate(() => [...document.querySelectorAll('.dych h2')].map(e => e.textContent));
  check('weigh-in calendar shows', t.includes('Weigh-in calendar'), t);
  check('training load and recovery shows', t.includes('Training load and recovery'), t);
  check('sleep and HRV shows', t.includes('Sleep and HRV'), t);
  check('food against target shows', t.includes('Food against target'), t);
  check('sleep average in Recovery trends is a number', await h.page.evaluate(() => !/NaN/.test(document.getElementById('view').textContent)));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const e = await open({ hash: '#progress/body', mut: D => D.daily.forEach(r => { r[8] = ''; r[9] = ''; }) });
  check('with no data the new chart cards stay hidden', await e.page.evaluate(() => !document.querySelector('.dych')));
  check('no errors (empty)', !e.errs.length, e.errs.slice(0, 3)); await e.browser.close(); })();
