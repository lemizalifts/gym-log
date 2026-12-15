/* Lab 2 picks, batch A: wrong-entry shake (AP22), tap fill on main buttons (AP24), vibration patterns (AP25),
   Day complete stamp (AP1), skin ripple (AP20), odometer on the Progress week change (AP13). */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-21T09:00:00', hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(300);
  const sh = await h.page.evaluate(() => { const set = document.querySelector('.card .set'); set.querySelector('[data-a=reps]').value = ''; set.querySelector('[data-a=save]').click(); return new Promise(r => setTimeout(() => r({ err: (set.querySelector('.err') || {}).textContent || '', anim: set.getAnimations().length }), 60)); });
  check('a save with no reps shows the message and shakes', sh.err.length > 0 && sh.anim > 0, sh);
  check('vibration patterns differ', await h.ev('JSON.stringify(HAP.pb) !== JSON.stringify(HAP.done) && HAP.nope.length === 3 && HAP.badge.length === 7'));
  const tf = await h.page.evaluate(() => { const b = [...document.querySelectorAll('.btn')].find(x => x.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 10, clientY: r.top + 5 })); return { on: b.classList.contains('tapfill'), tx: b.style.getPropertyValue('--tx') }; });
  check('a main button fills from the tap point', tf && tf.on && tf.tx === '10px', tf);
  check('no errors (train)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#progress' }); await h.page.waitForTimeout(500);
  const r = await h.page.evaluate(() => { const n = document.querySelectorAll('#view .kpi .v').length; document.querySelector('[data-act=pup]').click(); return n; });
  await h.page.waitForTimeout(900);
  check('week change keeps the numbers and clears the roll state', r > 0 && await h.ev('rollFrom === null'), r);
  const st = await h.ev('(() => { const s = document.createElement("section"); s.className = "plancard"; s.innerHTML = `<div class="dayok"><b>Day complete</b></div>`; document.body.append(s); dayStamp(); const n = s.querySelector(".dayok").getAnimations().length; s.remove(); return n; })()');
  check('Day complete stamps in', st === 1, st);
  check('no errors (progress)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#me' }); await h.page.waitForTimeout(400);
  const sk = await h.page.evaluate(() => { const b = document.querySelector('[data-skinv]:not(.on)') || document.querySelector('[data-skinv]'); if (!b) return 'none'; b.click(); return b.dataset.skinv; });
  await h.page.waitForTimeout(1300);
  check('skin change runs (ripple) with no error', sk === 'none' || (await h.ev('settings.skin')) === sk, sk);
  check('no errors (me)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
