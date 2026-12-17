/* Feedback batch of 15 Dec (1.78.0): Progress week, unscored lifts shown, guard per muscle, swap in later weeks,
   rolling partials / hold strip, Cardio day detail, dumbbell label. */
const { open, check } = require('../lib.js');
const row = (D, wk, day, plain) => D.log.find(r => r[0] === wk && r[1] === day && r[26] === plain);
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => {
  fill(row(D, '1', 'D1', 'Standing calf raise'), '200', [['10', '1'], ['10', '0']]);
  fill(row(D, '1', 'D1', 'Leg press (feet low)'), '240', [['10', '1'], ['10', '0']]);
  fill(row(D, '1', 'D5', 'Machine shrug'), '100', [['12', '1'], ['10', '0']]);
  fill(row(D, '1', 'D1', 'Pendulum squat'), '160', [['8', '1'], ['7', '0']]);
  D.mach = [['Standing calf raise', '1', '', '1', '', '', '', '', '', 'pin', '', '', ''], ['Machine shrug', '1', '', '', '', '', '', '', '', 'kg', '', '', '']];
};
(async () => {
  let h = await open({ now: '2026-12-19T10:00:00', hash: '#progress', mut });
  check('Progress opens on this week, not Intro', await h.ev('pWeek') === 1);
  const g = JSON.parse(await h.ev('JSON.stringify(strength("now").groups.filter(g => ["Calves","Traps"].includes(g.g)).map(g => [g.g, g.unscored.map(u => u.name), g.parts.map(p => [p.e.name, Math.round(p.e.score), Math.round(p.used), p.guard])]))'));
  const G = n => g.find(z => z[0] === n);
  check('pin calf raise listed as logged, not scored', G('Calves')[1].includes('Standing calf raise'), g);
  check('a muscle with one lift is not pulled to other muscles', G('Traps')[2].length === 1 && !G('Traps')[2][0][3] && G('Traps')[2][0][1] === G('Traps')[2][0][2], g);
  await h.ev('openMuscle("Calves")'); await h.page.waitForTimeout(300);
  const txt = await h.page.evaluate(() => document.querySelector('#muscle .sheetbody').innerText);
  check('muscle sheet names the logged calf raise', /Logged, not scored/i.test(txt) && /Standing calf raise/i.test(txt) && !/No calf raise logged/i.test(txt));
  await h.page.evaluate(() => document.querySelector('[data-unitfix="lb"]').click()); await h.page.waitForTimeout(300);
  check('unit fix scores it', await h.ev('strength("now").groups.find(g => g.g === "Calves").parts.some(p => p.e.name === "Standing calf raise")'));
  check('no errors (progress)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2026-12-15T17:00:00', hash: '#train', mut });
  const i = await h.ev('rows.findIndex(x => x.week === 1 && x.day === "D2" && x.orig === "Chest-supported T-bar row (wide)")');
  await h.ev(`swapTo(rows[${i}], "Iso-Lateral High Row")`); await h.page.waitForTimeout(400);
  check('swap asks about later weeks', await h.page.evaluate(i => !!document.querySelector(`.card[data-i="${i}"] [data-a=fwdyes]`), i));
  await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-a=fwdyes]`).click(), i); await h.page.waitForTimeout(400);
  check('later weeks take the swap', await h.ev('rows.filter(y => y.day === "D2" && y.orig === "Chest-supported T-bar row (wide)" && y.week > 1).every(y => y.plain === "Iso-Lateral High Row")'));
  const j = await h.ev('rows.findIndex(x => x.week === 1 && x.day === "D2" && /Overhead cable triceps/.test(x.plain))');
  await h.page.evaluate(j => { const b = document.querySelector(`.card[data-i="${j}"] input[data-fnum="SH"]`); b.value = '8'; b.dispatchEvent(new Event('change', { bubbles: true })); }, j); await h.page.waitForTimeout(300);
  check('stretch hold of 8 s logs SH8', await h.ev(`rows[${j}].flag`) === 'SH8');
  const k = await h.ev('rows.findIndex(x => x.week === 1 && x.day === "D2" && /Incline DB curl/.test(x.plain))');
  check('dumbbell card says per dumbbell', await h.page.evaluate(k => /per dumbbell/i.test(document.querySelector(`.card[data-i="${k}"] .load label`).innerText), k));
  check('no errors (train)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2026-12-15T17:00:00', hash: '#plan/cardio', mut });
  await h.page.waitForTimeout(300); await h.page.evaluate(() => document.querySelectorAll('[data-cdpick]')[5].click()); await h.page.waitForTimeout(300);
  check('tapping a day shows its numbers', await h.page.evaluate(() => !!document.querySelector('.cl-day')));
  check('no errors (cardio)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
