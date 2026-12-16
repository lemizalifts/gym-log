// Kyle 16 Dec 19:51: fat share is his pick inside Fuel Part 8 (25-35% of calories); carbs fill the rest at the same calories and protein.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ hash: '#me/targets', settings: { weight: '76.7', nutri: 'auto', height: '178', age: '30', gender: 'male', activity: 'some', days: '4', mins: '75', goals: ['muscle'] } }); await h.page.waitForTimeout(500);
  const r = await h.ev(`(() => { const out = {}; for (const v of ['', '25', '30', '35']) { settings.fatPct = v; const n = nutriPlan(); out[v || 'auto'] = [n.kcal, n.prot, n.fat, n.carb, Math.round(n.fat * 9 / n.kcal * 100)]; } settings.fatPct = ''; return out; })()`);
  check('auto on a gain goal stays 30%', r.auto[4] === 30, r.auto);
  check('25%: same kcal and protein, less fat, more carbs', r['25'][0] === r.auto[0] && r['25'][1] === r.auto[1] && r['25'][4] === 25 && r['25'][3] > r.auto[3], r['25']);
  check('35% works too', r['35'][4] === 35, r['35']);
  const chip = await h.page.evaluate(() => { const c = document.querySelector('.chips[data-set="fatPct"] button[data-v="25"]'); if (c) c.click(); return !!c; }); await h.page.waitForTimeout(500);
  const t = await h.ev(`[settings.fatPct, num(tgt("Fat target")), num(tgt("Carbohydrate target"))]`);
  check('tap 25%: saved and the targets change at once', chip && t[0] === '25' && t[1] < r.auto[2] + 1 && t[2] > r.auto[3] - 1, t);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
