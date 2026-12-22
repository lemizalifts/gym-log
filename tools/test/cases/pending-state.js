const { open, check, until } = require('../lib.js');
const save = (h, k) => h.page.evaluate(([i, k]) => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="' + k + '"]');
  const ld = c.querySelector('[data-a=load]'); if (ld && !ld.value) { ld.value = '100'; ld.dispatchEvent(new Event('input', { bubbles: true })); ld.dispatchEvent(new Event('change', { bubbles: true })); }
  const r = set.querySelector('[data-a=reps]'); r.value = '8'; r.dispatchEvent(new Event('input', { bubbles: true })); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector('[data-a=save]').click(); }, [h.ci, k]);
const line = h => h.page.evaluate(i => { const e = document.querySelector('.card[data-i="' + i + '"] .pendline'); return e ? [e.hidden, e.textContent] : null; }, h.ci);
const says = re => `[...document.querySelectorAll('.pendline')].some(e => !e.hidden && ${re}.test(e.textContent))`;
const start = async mode => { const h = await open({ hash: '#train', token: true, mode, ls: { 'gl.signedIn': true } }); await h.ev('week = 1; day = "D1"; curEx = 1; sdOpen.add("1|D1"); render()'); await h.page.waitForTimeout(300); h.ci = await h.ev('rows.indexOf(dayRows(week, day)[1])'); return h; };
(async () => {
  let h = await start('ok'); await save(h, 0); await until(h, 'queue.length === 0 && loggedSets(dayRows(week, day)[1]) === 1'); for (let i = 0; i < 200 && !h.writes.length; i++) await h.page.waitForTimeout(50); await h.page.waitForTimeout(500);
  let l = await line(h); check('online: no waiting line', l && l[0] === true && (await h.ev('queue.length')) === 0, l); check('online: write sent', h.writes.length >= 1, h.writes.length); await h.browser.close();

  h = await start('offline'); await save(h, 0); await until(h, says('/On this phone/')); await until(h, 'queue.length >= 1');
  l = await line(h); check('offline: line says on this phone', l && !l[0] && /On this phone/.test(l[1]), l); check('offline: queue holds it', (await h.ev('queue.length')) >= 1);
  
  await h.page.reload(); await h.page.waitForTimeout(500); await h.ev('week = 1; day = "D1"; curEx = 1; sdOpen.add("1|D1"); render()'); await until(h, says('/On this phone/'));
  l = await line(h); check('after reload: still says on this phone', l && !l[0] && /On this phone/.test(l[1]), l);
  h.state.mode = 'ok'; await h.ev('flush()'); await until(h, says('/In your sheet/'));   // the text flips letter by letter first (B4)
  l = await line(h); check('signal back: says in your sheet', l && !l[0] && /In your sheet/.test(l[1]), l);
  await h.page.waitForTimeout(2100); l = await line(h); check('then the line goes', l && l[0] === true, l); check('offline run: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await start('hang'); await save(h, 0); await h.page.waitForTimeout(600); await save(h, 1); await h.page.waitForTimeout(600);
  const logged = await h.ev('loggedSets(dayRows(week, day)[1])'); l = await line(h);
  check('hanging request: card not frozen, 2 sets logged', logged === 2, logged); check('hanging request: line says on this phone', l && !l[0] && /On this phone/.test(l[1]), l);
  await h.page.waitForTimeout(21000); const ban = await h.page.locator('#banner').innerText();
  check('after 20 s the hung write counts as no signal', /waiting/.test(ban), ban.replace(/\s+/g, ' ').slice(0, 80)); await h.browser.close();
})();
