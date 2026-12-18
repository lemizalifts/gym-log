// Fuel 1.1 (evidence check 18 Dec 2026): resting burn equations miss by about 15% for one person, so "How it is worked out"
// gives a maintenance range next to the single number. The targets themselves do not change.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ hash: '#me/targets', settings: { weight: '76.7', nutri: 'auto', height: '178', age: '30', gender: 'male', activity: 'some', days: '4', mins: '75', goals: ['muscle'] } }); await h.page.waitForTimeout(500);
  const n = await h.ev(`(() => { const n = nutriPlan(); return [n.maint, n.rmr, n.act[3], n.kcal]; })()`);
  const e = 0.15 * n[1] * n[2], lo = Math.round((n[0] - e) / 50) * 50, hi = Math.round((n[0] + e) / 50) * 50;
  const txt = await h.page.evaluate(() => document.body.textContent);
  check('range line is shown', txt.includes(`between about ${lo} and ${hi} kcal`), [lo, hi]);
  check('range holds the single number', lo < n[0] && n[0] < hi, n);
  check('line is a plain sentence', /about 15% too high or too low\./.test(txt));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
