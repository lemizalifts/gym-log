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
/* batch A2: review call stamp (AP16), rank key climbs (AP14) */
(async () => {
  const h = await open({ now: '2027-01-04T20:00:00', hash: '#progress/strength' }); await h.page.waitForTimeout(600);
  const st = await h.ev('(() => { const d = document.createElement("div"); d.className = "dec"; d.innerHTML = "<button class=on>ADD</button><button>HOLD</button>"; document.body.append(d); decStamp(d.firstChild, 0); const n = d.firstChild.getAnimations().length, o = getComputedStyle(d.lastChild).opacity; d.remove(); return [n, o]; })()');
  check('a picked call stamps and the others fade', st[0] >= 1 && +st[1] < 0.5, st);
  const ld = await h.ev('(() => { const d = document.createElement("div"); d.innerHTML = `<div class="tlegend tladder"><span class="past">A</span><span class="you">B</span><span>C</span></div>`; document.body.append(d); ladderFx(d); const n = [...d.querySelectorAll("span")].map(x => x.getAnimations().length); d.remove(); return n; })()');
  check('rank key lights up to your rank only', ld.join() === '1,1,0', ld);
  check('no errors (A2)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
/* CH5: the number beside a bar counts up with the bar */
(async () => {
  const h = await open({ now: '2027-01-04T20:00:00', hash: '#progress' }); await h.page.waitForTimeout(300);
  const r = await h.ev('(() => { const d = document.createElement("div"); d.className = "bars"; d.innerHTML = `<div class="bar"><span>Chest</span><span class="tr2"><i style="width:60%"></i></span><span class="v">12.5</span></div><div class="bar"><span>Back</span><span class="tr2"><i style="width:0%"></i></span><span class="v">–</span></div>`; d.style.width = "300px"; document.body.append(d); growBars(d); const a = [...d.querySelectorAll(".v")].map(x => x.textContent); return new Promise(res => setTimeout(() => { const b = [...d.querySelectorAll(".v")].map(x => x.textContent); d.remove(); res([a, b]); }, 1100)); })()');
  check('bar number starts at 0 and ends on its value; a dash stays', r[0].join() === '0.0,–' && r[1].join() === '12.5,–', r);
  check('no errors (CH5)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
