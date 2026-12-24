const { open, check } = require('../lib.js');
const save = (h, i) => h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="0"]'), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
  const ld = c.querySelector('[data-a=load]'); ld.value = '100'; f(ld, 'input'); f(ld, 'change'); const r = set.querySelector('[data-a=reps]'); r.value = '8'; f(r, 'input'); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector('[data-a=save]').click(); }, i);
const tm = h => h.page.evaluate(() => [document.getElementById('timer').classList.contains('on'), document.getElementById('tT').textContent, document.getElementById('tX').textContent]);
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200); const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await save(h, i); await h.page.waitForTimeout(400);
  let t = await tm(h); check('timer runs after a set', t[0] && /^(3:00|2:59)$/.test(t[1]), t);
  await h.page.clock.fastForward(40000); await h.page.reload(); await h.page.waitForTimeout(500);
  t = await tm(h); check('after reload the timer is back with the time left', t[0] && /^2:(1\d|20)$/.test(t[1]) && /Set 2 next/.test(t[2]), t);
  const sec = x => +x[1].split(':')[0] * 60 + +x[1].split(':')[1]; t = await tm(h); const was = sec(t);   // a slow machine loses some seconds here, so the time is measured against the time before the tap
  await h.page.evaluate(() => document.getElementById('tPlus').click()); await h.page.clock.fastForward(500); await h.page.reload(); await h.page.waitForTimeout(500);
  t = await tm(h); check('+15 is kept over a reload', t[0] && sec(t) > was + 4 && sec(t) <= was + 15, [was, ...t]);
  await h.page.evaluate(() => document.getElementById('tSkip').click()); await h.page.reload(); await h.page.waitForTimeout(500);
  t = await tm(h); check('Done clears it: no timer after reload', !t[0], t);
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200); await h.page.evaluate(() => { localStorage.setItem('gl.rest', JSON.stringify({ end: Date.now() - 16 * 60000, txt: 'x' })); }); await h.page.reload(); await h.page.waitForTimeout(500);
  t = await tm(h); check('a rest that ended over 15 min ago does not come back (17 Dec: under 15 min it comes back as Go)', !t[0] && (await h.page.evaluate(() => localStorage.getItem('gl.rest'))) === null, t);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
