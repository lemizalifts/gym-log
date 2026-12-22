const { open, check } = require('../lib.js');
const mut = D => { while (D.review.length < 3) D.review.push([]); const r = D.review[1]; while (r.length < 60) r.push(''); r[0] = '1'; r[53] = 'ADD'; r[58] = 'HOLD'; };
const run = async goals => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/build', settings: { goals }, mut });
  const o = await h.ev(`(() => { const p = pbBuild(pbDefaults()); const comp = [], iso = []; p.ses.forEach(s => s.ex.forEach(x => (x.comp ? comp : iso).push([x.reps, x.rest]))); return { mode: goalMode(), s0: sugOf(1, 0), s1: sugOf(1, 1), comp: [...new Set(comp.map(c => c.join(" / ")))], iso: [...new Set(iso.map(c => c.join(" / ")))] }; })()`);
  await h.page.evaluate(() => document.querySelector('[data-act=pbbuild]').click()); await h.page.waitForTimeout(100);   /* the click runs render() at once; 100 ms lets its 50 ms scroll timer run, so an error there still fails 'no errors' */
  o.note = await h.page.evaluate(() => (document.querySelector('#pbgoal') || {}).innerText || ''); /* absent = '' at once (a locator waited 30 s) */ o.errs = h.errs; await h.browser.close(); return o; };
(async () => {
  const m = await run(['muscle']), st = await run(['strength']), sm = await run(['muscle', 'strength']), ms = await run(['strength', 'muscle']), hs = await run(['health', 'strength']), cut = await run(['fatloss']), rc = await run(['muscle', 'fatloss']), rl = await run(['fatloss', 'muscle']), none = await run([]);
  check('muscle goal: nothing changes', m.mode === '' && m.s0 === 'ADD' && m.comp.includes('6-10 / 2.5 min') && !m.note, [m.s0, m.comp]);
  check('no goals: nothing changes', none.mode === '' && none.s0 === 'ADD' && JSON.stringify(none.comp) === JSON.stringify(m.comp));
  check('strength: compounds 5-8 with 2.5-3 min', st.mode === 'strength' && st.comp.every(c => /^5-8 \/ (3|2\.5) min$/.test(c)) && st.comp.length === 2, st.comp);
  check('strength: accessory lifts unchanged', JSON.stringify(st.iso) === JSON.stringify(m.iso), st.iso); check('strength: review still says ADD', st.s0 === 'ADD');
  check('strength: builder says why', /Get stronger without Build muscle/.test(st.note));
  check('goals have no order: strength picked second still counts', hs.mode === 'strength', hs.mode);
  check('goals have no order: strength with muscle = muscle rules, either order', sm.mode === '' && ms.mode === '', [sm.mode, ms.mode]);
  check('fat loss: ADD becomes HOLD with the reason', cut.mode === 'cut' && /^HOLD \(fat loss goal/.test(cut.s0), cut.s0); check('fat loss: a HOLD stays HOLD', /^HOLD/.test(cut.s1), cut.s1);
  check('fat loss: plan reps unchanged', JSON.stringify(cut.comp) === JSON.stringify(m.comp)); check('fat loss: builder says why', /Lose fat without Build muscle/.test(cut.note));
  check('fat loss with muscle = recomposition, no cut, either order', rl.mode === '' && rc.mode === '' && rc.s0 === 'ADD' && rl.s0 === 'ADD', [rl.mode, rc.mode]);
  check('no errors', [m, st, sm, ms, hs, cut, rc, rl, none].every(o => !o.errs.length), [m, st, cut].map(o => o.errs.slice(0, 2)));
})();
