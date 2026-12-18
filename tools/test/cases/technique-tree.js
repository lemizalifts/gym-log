/* BS26: technique tree by training age (suggest only, nothing locked). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { ['1', '2'].forEach(w => D.log.filter(r => r[0] === w && r[1] === 'D1').forEach(r => fill(r, '40', [['10', '1'], ['9', '2']]))); };
(async () => {
  const h = await open({ now: '2027-01-30T09:00:00', hash: '#progress/strength', mut, settings: { exp: 'start' } });
  const a = JSON.parse(await h.ev('JSON.stringify({ mo: techMonths(), u: [...techUsed()] })'));
  check('a new lifter with 2 weeks logged is at month 0', a.mo === 0, a);
  check('sets at 0 to 3 RIR count as hard straight sets used', a.u.includes('hard'), a.u);
  await h.ev('render()'); await h.page.waitForTimeout(300);
  const t = await h.page.evaluate(() => { const c = document.querySelector('#techc'); c.querySelector('details').open = true; return c.innerText; });
  check('a month-0 lifter with hard sets used has no open next step', /You have used every technique suggested/i.test(t), t.slice(0, 160));
  check('later techniques are shown, not locked', /Drop sets/i.test(t) && /Suggested from month 6/i.test(t) && /Nothing is locked/i.test(t), t.slice(0, 400));
  check('drop sets say growth is about the same as straight sets', /about the same as straight sets/i.test(t));
  const b = JSON.parse(await h.ev('settings.exp = "1to3"; rows.find(y => loggedSets(y)).name += " [DS]"; JSON.stringify({ mo: techMonths(), u: [...techUsed()] })'));
  check('1 to 3 years starts at month 24', b.mo === 24, b);
  check('a [DS] tag marks drop sets as used', b.u.includes('DS'), b.u);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
