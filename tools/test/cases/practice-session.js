/* BS73 (1.144.0): guided practice session that writes nothing; offered once on first use. */
const { open, check } = require('../lib.js');
const mut = D => { D.log.forEach(r => { for (let k = 7; k < 47; k++) r[k] = k === 25 || k === 26 ? r[k] : ''; }); };   // a new user: nothing logged
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true, mut });
  check('Today offers the practice session once', await h.page.evaluate(() => /Do you want a guided practice session/.test(document.querySelector('.pracoffer')?.innerText || '')));
  const realCache = await h.page.evaluate(() => localStorage.getItem('gl.cache'));
  await h.page.evaluate(() => document.querySelector('[data-act=pracgo]').click()); await h.page.waitForTimeout(400);
  check('practice bar with 4 steps', await h.page.evaluate(() => document.querySelectorAll('#pracbar li').length === 4));
  check('Train is open', await h.ev('route') === 'train');
  const n0 = h.writes.length;
  await h.ev('(() => { const x = dayRows(week, day)[0]; x.load = "20"; x.s[0] = { reps: "10", rir: "3", load: "20", part: "", split: "" }; stampSession(); writeLog(x, "sets"); })()'); await h.page.waitForTimeout(800);
  check('logging a set ticks step 1', await h.page.evaluate(() => document.querySelector('#pracbar li').classList.contains('ok')));
  check('nothing was sent to the sheet', h.writes.length === n0, h.writes.slice(n0));
  check('the phone storage is untouched (cache, queue, session clock)', await h.page.evaluate(c => localStorage.getItem('gl.cache') === c && !JSON.parse(localStorage.getItem('gl.queue') || '[]').length && !localStorage.getItem('gl.sess'), realCache));
  check('the offer is not shown again', await h.page.evaluate(() => localStorage.getItem('gl.practiceAsked') === '1'));
  await h.page.evaluate(() => document.querySelector('[data-act=pracend]').click()); await h.page.waitForTimeout(1200);
  check('ending practice puts everything back (no logged set)', await h.ev('!PRACTICE && !dayRows(planFor(today0()).week, planFor(today0()).code)[0].s.some(z => z.reps !== "")'));
  check('no practice bar and no offer after', await h.page.evaluate(() => !document.getElementById('pracbar') && !document.querySelector('.pracoffer')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
