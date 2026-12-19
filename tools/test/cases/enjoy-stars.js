/* 1.219.0 (Kyle 19 Dec, FK3): a session with every planned set saved shows the recap only after Finish, so this test taps it (gl.fin). Deliberate spec change. */
/* GC10 (1.144.0): optional enjoyment stars on the done screen, saved to Daily BN. No pop-up. */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', Array.from({ length: +r[3] || 3 }, () => ['10', '1']))); };
(async () => {
  const h = await open({ now: '2026-12-14T20:00:00', hash: '#train', mut, token: true });
  await h.ev('ls.set("gl.fin", { ...ls.get("gl.fin", {}), "1|D1": 1 }); ls.set("gl.grid66", { [settings.sheetId]: 1 }); week = 1; day = "D1"; render()'); await h.page.waitForTimeout(300);
  check('done screen shows 5 stars, none on', await h.page.evaluate(() => document.querySelectorAll('.sdone .stars button').length === 5 && !document.querySelector('.sdone .stars .on')));
  check('the row says it is optional', await h.page.evaluate(() => /Optional/.test(document.querySelector('.enjoy').innerText)));
  check('no sheet or pop-up opens by itself', await h.page.evaluate(() => !document.querySelector('.sheet.on')));
  const n0 = h.writes.length;
  await h.page.evaluate(() => document.querySelector('.stars [data-v="4"]').click()); await h.page.waitForTimeout(900);
  check('4 stars light up', await h.page.evaluate(() => document.querySelectorAll('.stars .on').length === 4));
  check('saved in the cache (Daily BN)', await h.ev('String(D.daily[sessIdx(1, "D1")][colIdx("BN")])') === '4');
  check('written to the sheet at Daily BN', h.writes.slice(n0).some(w => /Daily!BN\d+/.test(w) && /"4"/.test(w)), h.writes.slice(n0).map(w => w.slice(0, 160)));
  await h.page.evaluate(() => document.querySelector('.stars [data-v="4"]').click()); await h.page.waitForTimeout(300);
  check('tapping the same star again clears it', await h.ev('String(D.daily[sessIdx(1, "D1")][colIdx("BN")])') === '');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
