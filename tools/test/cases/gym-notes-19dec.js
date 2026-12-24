/* Kyle's gym notes, 19 Dec: 12:21 Today rings (since NX1 B, 21 Dec: the Morning count) fill the moment an answer is in (not after the save reaches the sheet),
   13:10 a long "Instead of ..." tag wraps instead of being cut off, 13:17 the evidence sheet title fits and the grade
   key is one compact row with this insight's grade marked. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#today', mode: 'hang' });   // writes never answer: the ring must not wait for them
  await h.page.waitForTimeout(600);
  const ringTxt = () => h.page.evaluate(() => document.querySelector('details.sec[data-sec=morning] .tick')?.textContent.replace('/', ' of ') || '');
  const before = await ringTxt();
  const inp = await h.page.$('details.sec[data-sec=morning] input[data-col][data-type]');
  check('Today has a Morning ring and a typed Morning field', !!before && !!inp, before);
  if (inp) { await h.page.evaluate(el => { el.closest('details').open = true; }, inp); await inp.fill('72');   /* the first Morning box is Weight: 7 kg is refused since the 25-350 kg range (nutrition-inputs) */ await inp.evaluate(el => el.dispatchEvent(new Event('change', { bubbles: true }))); }
  await h.page.waitForTimeout(150);
  const after = await ringTxt();
  check('the Morning ring counts the answer at once, while the save is still waiting', +after.split(' ')[0] === +before.split(' ')[0] + 1, before + ' -> ' + after);
  check('no errors (rings)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  const g = await open({ hash: '#train', mut: D => { D.log.filter(r => r[0] == '1' && r[1] == 'D6').forEach((r, k) => { if (k === 1) r[2] = 'Chest-supported machine row (neutral grip, wide)'; }); } });
  await g.ev('(week = 1, day = "D6", curEx = 1, render())'); await g.page.waitForTimeout(600);
  const t = await g.page.evaluate(() => { const e = [...document.querySelectorAll('.tags .tag')].find(e => /Instead of/i.test(e.textContent)); return e && [e.scrollHeight, e.clientHeight, e.scrollWidth, e.clientWidth]; });
  check('a long "Instead of" tag shows all its text (no cut-off)', t && t[0] <= t[1] + 1 && t[2] <= t[3] + 1, t);
  await g.page.click('.tli.on .evchip'); await g.page.waitForTimeout(500);
  const ev = await g.page.evaluate(() => { const h2 = document.querySelector('#evsheet .sheethead h2, .sheet.on .sheethead h2'); const k = document.querySelectorAll('.evkey span'); const on = document.querySelector('.evkey span.on b');
    return { title: h2 && [h2.textContent, h2.scrollWidth <= h2.clientWidth + 1], n: k.length, on: on && on.textContent, rows: new Set([...k].map(s => Math.round(s.getBoundingClientRect().top))).size }; });
  check('the evidence sheet title fits on the phone', ev.title && ev.title[1], ev.title);
  check('the grade key shows A to D once, with this grade marked', ev.n === 4 && ev.on === 'A', ev);
  check('the grade key is one compact row', ev.rows === 1, ev.rows);
  check('no errors (train)', !g.errs.length, g.errs.slice(0, 3)); await g.browser.close();
})();
