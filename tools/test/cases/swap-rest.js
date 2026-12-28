// A swapped exercise keeps the rest time of its plan row. The cue follows the lift: the old lift's cue never shows for another lift.
const { open, check, logSet, lift, moreAll } = require('../lib.js');
(async () => {
  // week 2 D1. Pendulum squat: 3 min, alt "Hack squat (deep)" is not in the plan. Leg press (feet low): 2.5 min, alt "Belt squat" is in the plan on D5 (here with 2 min).
  const mut = D => { D.prog.find(v => v[16] === 'Belt squat')[13] = '2 min'; };
  const h = await open({ hash: '#train', now: '2026-12-21T09:00:00', token: true, mut, settings: { smartRest: false } }); await h.page.waitForTimeout(500);
  const idx = n => h.ev(`rows.findIndex(x => x.week === 2 && x.day === "D1" && x.orig === ${JSON.stringify(n)})`);
  const cue = i => h.page.evaluate(i => (document.querySelector(`.card[data-i="${i}"] details.cue`) || { textContent: '' }).textContent, i);
  const rest = async i => { await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(300); return h.ev('tTot'); };
  const sq = await idx('Pendulum squat'), lp = await idx('Leg press (feet low)');
  check('before a swap the card shows the plan cue', /Heeled shoes/.test(await cue(sq)), await cue(sq));

  await moreAll(h); await h.page.selectOption(`.card[data-i="${sq}"] select[data-a=swap]`, 'Hack squat (deep)'); await h.page.waitForTimeout(500);
  check('swap to a lift that is not in the plan', await h.ev(`rows[${sq}].plain`) === 'Hack squat (deep)');
  check('the old lift\'s cue does not show for the new lift', (await cue(sq)) === '', await cue(sq));
  const t1 = await rest(sq);
  check('rest timer keeps the plan row\'s 3 min (not the 90 s fallback)', t1 === 180000, t1);

  await lift(h, lp); await moreAll(h); await h.page.selectOption(`.card[data-i="${lp}"] select[data-a=swap]`, 'Belt squat'); await h.page.waitForTimeout(500);
  const c2 = await cue(lp);
  check('a new lift that is in the plan shows its own cue', /Torso upright/.test(c2) && !/Feet low/.test(c2), c2);
  const t2 = await rest(lp);
  check('rest timer keeps this row\'s 2.5 min (not the 2 min of the new lift\'s own row)', t2 === 150000, t2);

  await h.page.setViewportSize({ width: 1280, height: 800 }); await h.ev('location.hash = "#plan/program"; 1'); await h.page.waitForTimeout(800);
  const tbl = await h.page.evaluate(() => [...document.querySelectorAll('table.pgt tr')].map(r => [...r.cells].map(c => c.textContent.trim())).filter(c => /Hack squat \(deep\)|Belt squat/i.test(c[0])).map(c => c[0] + ' = ' + c[4]));
  check('Plan table shows the plan row rest for swapped lifts', tbl.some(t => /Hack squat \(deep\) = 3 min/i.test(t)) && tbl.some(t => /Belt squat = 2\.5 min/i.test(t)), tbl);

  const sh = await h.ev('workoutData(2, "D1").ex.filter(e => /Hack squat \\(deep\\)|Belt squat/.test(e[0])).map(e => e[0] + " = " + e[4])');
  check('a shared session carries the plan row rest', sh.join() === 'Hack squat (deep) = 3 min,Belt squat = 2.5 min', sh);
  await h.page.setViewportSize({ width: 390, height: 800 }); await h.ev('location.hash = "#train"; 1'); await h.page.waitForTimeout(500);
  await lift(h, sq);  await moreAll(h); await h.page.selectOption(`.card[data-i="${sq}"] select[data-a=swap]`, '__undo'); await h.page.waitForTimeout(500); await h.page.locator('.swapask button', { hasText: 'already' }).click(); await h.page.waitForTimeout(500);
  check('swap back: the plan cue is back', /Heeled shoes/.test(await cue(sq)), await cue(sq));
  // Seated leg curl is in the plan on D1 (2 min) and on D3 (90 s): each day uses its own row
  const d3 = await h.ev('rows.findIndex(x => x.week === 2 && x.day === "D3" && x.orig === "Seated leg curl")');
  check('a lift on two days uses the rest of that day\'s plan row', (await h.ev(`[planOf(rows[${d3}]).rest, planOf(rows.find(x => x.week === 2 && x.day === "D1" && x.orig === "Seated leg curl")).rest]`)).join() === '90 s,2 min');
  const i0 = await h.ev('rows.filter(x => x.week === 0).every(x => planOf(x).rest === (prog[x.plain] || {}).rest)');
  check('intro week rows are unchanged', i0 === true, i0);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
