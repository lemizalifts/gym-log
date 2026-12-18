/* Kyle 18 Dec 19:20: a session finished early (abs skipped), then an exercise opened from the recap. The Train tab must say
   the session is finished and lead back to the recap; before 1.166.0 it looked like a running session with no way back. */
const { open, check } = require('../lib.js');
const mut = D => { const rs = D.log.filter(r => r[0] === '1' && r[1] === 'D5'); rs.slice(0, rs.length - 1).forEach(v => { while (v.length < 47) v.push(''); v[7] = '40'; v[8] = '10'; v[9] = '1'; v[29] = '40'; }); };
(async () => {
  const h = await open({ now: '2026-12-18T19:15:00', hash: '#train', mut });
  await h.ev('week = 1; day = "D5"; curEx = 0; render()'); await h.page.waitForTimeout(300);
  check('not finished yet: no recap', await h.page.evaluate(() => !document.querySelector('.sdone')));
  await h.page.evaluate(() => document.querySelector('[data-act=finish]').click()); await h.page.waitForTimeout(300);
  check('Finish session shows the recap', await h.page.evaluate(() => !!document.querySelector('.sdone')));
  await h.page.evaluate(() => { const d = document.querySelector('[data-sdex]'); if (d) d.open = true; document.querySelector('[data-act=sdopen]').click(); }); await h.page.waitForTimeout(300);
  const bar = await h.page.evaluate(() => (document.querySelector('.sdbackbar') || {}).innerText || '');
  check('the opened session says it is finished', /This session is finished/i.test(bar) && await h.ev('!!document.getElementById("deck")'), bar);
  check('no "Finish session" button while it is finished', await h.page.evaluate(() => !document.querySelector('[data-act=finish]')));
  await h.page.evaluate(() => document.querySelector('.sdbackbar [data-act=sdback]').click()); await h.page.waitForTimeout(300);
  check('"Back to the recap" shows the recap again', await h.page.evaluate(() => !!document.querySelector('.sdone') && !document.getElementById('deck')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
