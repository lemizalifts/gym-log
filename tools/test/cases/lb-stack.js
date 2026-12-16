// Kyle 16 Dec 18:36: a lb stack logged in kg (step 6.8 kg = 15 lb). Loads land on the stack's whole-kg labels: 7, 14, 20, 27, 34, 41.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train', mut: D => { D.mach = (D.mach || []).concat([['Atlantis standing lateral raise machine', '1', '0', '6.8', '', '', '', '', 'uni', 'kg'], ['Seated cable fly', '1', '0', '9', '', '', '', '', '', 'kg'], ['Standing single-leg curl', '1', '', '5', '', '', '', '', '', 'kg']]); } }); await h.page.waitForTimeout(300);
  const name = 'Atlantis standing lateral raise machine';
  const r = await h.ev(`(() => { const x = Object.assign({}, dayRows(week, day)[0], { plain: ${JSON.stringify(name)}, name: ${JSON.stringify(name)} });
    return { sl: lbStack(x), up: [20, 27, 34, 41].map(v => lbSnap(x, v + 6.8, v)), dn: [27, 34, 41].map(v => lbSnap(x, v - 6.8, v)), near: [lbSnap(x, 33.8, 27), lbSnap(x, 20.8, 14), lbSnap(x, 26.4, 20)],
      wu: (() => { x.reps = '10-15'; const s = warmup(x, 34); return s; })() }; })()`);
  check('step 6.8 kg on a kg machine reads as a 15 lb stack', r.sl === 15, r.sl);
  check('one step up lands on the real labels 27, 34, 41, 48', JSON.stringify(r.up) === '[27,34,41,48]', r.up);
  check('one step down: 20, 27, 34', JSON.stringify(r.dn) === '[20,27,34]', r.dn);
  check('a computed load snaps to the nearest label', JSON.stringify(r.near) === '[34,20,27]', r.near);
  const other = await h.ev(`(() => { const x = Object.assign({}, dayRows(week, day)[0], { plain: 'Standing single-leg curl', name: 'Standing single-leg curl' }); return [lbStack(x), lbSnap(x, 12.5, 10)]; })()`);
  check('a 5 kg step machine is not a lb stack and is not changed', other[0] === 0 && other[1] === 12.5, other);
  const fly = await h.ev(`(() => { const x = Object.assign({}, dayRows(week, day)[0], { plain: 'Seated cable fly', name: 'Seated cable fly' }); return lbStack(x); })()`);
  check('step 9 kg (about 20 lb) reads as a 20 lb stack', fly === 20, fly);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
