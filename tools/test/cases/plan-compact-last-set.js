/* 1.144.0: Plan day rows are compact (date on two lines, less padding); done and recap screens show the time of the last set. */
/* 1.165.0: a session that ended less than 30 min ago gets a "Finished at" stamp instead (session-end.js); 19:21 is 39 min before "now", so these checks cover the plain "Last set saved" line. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-17T20:00:00', hash: '#plan' });
  await h.page.waitForTimeout(400);
  const r = await h.page.evaluate(() => { const a = [...document.querySelectorAll('.dayrow')]; return { n: a.length, hi: Math.max(...a.map(e => e.getBoundingClientRect().height)), dd: a[0] && a[0].querySelector('.dd').innerHTML }; });
  check('plan shows the 7 days', r.n === 7, r);
  check('the date sits on two lines (day, then date)', /<br>/.test(r.dd), r.dd);
  check('no day row is taller than 66 px (was 80 before)', r.hi <= 66, r.hi);
  const t = await h.ev(`(() => { const s = new Date(2026, 11, 17, 18, 2).getTime(), e = new Date(2026, 11, 17, 19, 21).getTime(); return sdTime({ start: s, end: e }) + "|" + sdTime({}) + "|" + sdTime({ start: e, end: e }); })()`);
  const [a, b, c] = t.split('|');
  check('done screen line gives start and last set times', /Started at 18:02\. Last set saved at 19:21\./.test(a), a);
  check('no line when nothing was saved', b === '', b);
  check('one set only: last set time without a start time', /^<p[^>]*>Last set saved at 19:21\.<\/p>$/.test(c), c);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
