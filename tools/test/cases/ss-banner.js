/* Kyle's gym note 19 Dec 13:43 (superset banner wastes space) and his pick SS3: badge + "with <partner>" + Too far apart, one row. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train' });
  await h.ev('(week = 1, day = "D6", curEx = slides(dayRows(1, "D6")).findIndex(g => g.length > 1), render())'); await h.page.waitForTimeout(700);
  const r = await h.page.evaluate(() => { const s = document.querySelector('.ssgroup>.ssh'); return s && { h: s.getBoundingClientRect().height, t: s.textContent, split: !!s.querySelector('[data-ssx=split]') }; });
  check('a superset day shows the banner', !!r, r);
  check('the banner is short (under 60 px)', r && r.h < 60, r && r.h);
  check('it names the partner exercise and keeps Too far apart', r && /with /.test(r.t) && r.split, r && r.t);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
