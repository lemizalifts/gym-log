/* 1.83.0 batch: reps race bar under the reps field (TR7) and plates that slide on when the load changes (TR4). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', Array.from({ length: +r[3] || 3 }, () => ['10', '1']))); D.log.filter(r => r[0] === '2' && r[1] === 'D1').forEach(r => { r[6] = '50 x 10, 10, 10'; }); };   // col G = the sheet's "last week" text
(async () => {
  const h = await open({ now: '2026-12-28T20:00:00', hash: '#train', mut });
  await h.ev('week = 2; day = "D1"; curEx = 0; render()'); await h.page.waitForTimeout(400);
  const st = await h.page.evaluate(() => { const e = document.querySelector('.card [data-a=reps][data-last]'); return e ? { last: e.dataset.last, load: e.dataset.lastload, css: e.getAttribute('style') } : null; });
  check('reps field knows last time', st && st.last === '10' && /--rg:80\.0%;--ry:0\.0%/.test(st.css), st);
  const type = v => h.page.evaluate(v => { const e = document.querySelector('.card [data-a=reps][data-last]'), c = e.closest('.card'), ld = c.querySelector('[data-a=load]'); if (!ld.value) ld.value = '50'; e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return { beat: e.classList.contains('beat'), css: e.getAttribute('style') }; }, v);
  let r = await type('8'); check('8 reps: bar grows, not beaten', !r.beat && /--ry: ?64\.0%/.test(r.css), r);
  r = await type('11'); check('11 reps at the same load: beaten', r.beat, r);
  await h.page.evaluate(() => { const ld = document.querySelector('.card [data-a=reps][data-last]').closest('.card').querySelector('[data-a=load]'); ld.value = '40'; });
  r = await type('12'); check('more reps at a lower load: not beaten', !r.beat, r);
  const fx = await h.ev('(() => { const c = document.createElement("div"); c.innerHTML = `<div data-plates><div class="plates"><i class="pl">20</i><i class="pl">10</i></div></div>`; document.body.append(c); platesFx(c, ["20"]); const n = c.querySelectorAll(".pl"); const out = [n[0].getAnimations().length, n[1].getAnimations().length]; c.remove(); return out; })()');
  if (process.env.SHOT) { await type('11'); await h.page.setViewportSize({ width: 390, height: 1500 }); await h.page.waitForTimeout(300); await h.page.screenshot({ path: process.env.SHOT }); }
  check('only the new plate slides on', fx[0] === 0 && fx[1] === 1, fx);
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
   await h.browser.close();
})();
