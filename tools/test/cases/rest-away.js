// Kyle 16 Dec 17:40: the big rest timer shows only on Train; on other tabs only the Train tab countdown shows.
const { open, check } = require('../lib.js');
const save = (h, i) => h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="0"]'), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
  const ld = c.querySelector('[data-a=load]'); ld.value = '100'; f(ld, 'input'); f(ld, 'change'); const r = set.querySelector('[data-a=reps]'); r.value = '8'; f(r, 'input'); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector('[data-a=save]').click(); }, i);
const st = h => h.page.evaluate(() => { const t = document.getElementById('timer'), r = t.getBoundingClientRect(); return { on: t.classList.contains('on'), seen: r.top < innerHeight - 1, tab: !!document.querySelector('.tabs .trest') }; });
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200); const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await save(h, i); await h.page.waitForTimeout(600);
  let s = await st(h); check('on Train the big timer shows', s.on && s.seen && !s.tab, s);
  await h.page.evaluate(() => location.hash = '#today'); await h.page.waitForTimeout(700);
  s = await st(h); check('on Today the big timer is hidden and the tab countdown shows', s.on && !s.seen && s.tab, s);
  await h.page.evaluate(() => location.hash = '#train'); await h.page.waitForTimeout(700);
  s = await st(h); check('back on Train the big timer shows again', s.on && s.seen && !s.tab, s);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
