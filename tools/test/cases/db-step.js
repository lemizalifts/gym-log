/* Kyle's gym note 19 Dec 14:09: the coach said 14.5 kg for a dumbbell; most gyms step dumbbells by 2.5 kg.
   A dumbbell lift with no machine step set moves in 2.5 kg steps (12.5 -> 15, never 14.5). */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train' });
  const r = await h.ev(`(() => { const x = rows.find(y => /\\bDB\\b|dumbbell/i.test(y.plain)); if (!x) return null; return { n: x.plain, st: stepFor(x, 12.5), up: roundTo(12.5 + stepFor(x, 12.5), stepFor(x, 12.5)) }; })()`);
  check('a dumbbell lift is in the plan', !!r, r);
  check('dumbbells step by 2.5 kg', r && r.st === 2.5, r);
  check('one step up from 12.5 kg is 15 kg, not 14.5 kg', r && r.up === 15, r);
  const loads = await h.ev(`rows.filter(y => /\\bDB\\b|dumbbell/i.test(y.plain)).map(y => coach(y)).filter(c => c && c.load != null).map(c => c.load)`);
  check('no coach load for a dumbbell is off the 2.5 kg grid', loads.every(v => Math.abs(v / 2.5 - Math.round(v / 2.5)) < 1e-6), loads.slice(0, 12));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
