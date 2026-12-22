/* AF build batch 1 (Kyle's yes marks on the 200-features page): Progress › Strength cards. AF39 this year's bests, AF202 fresh start
   for bests, AF56 effort trend, AF58 sets per muscle by month, AF43 balance of the week (counts only), AF44 block against block,
   AF41 percent table on the exercise page. */
const { open, check } = require('../lib.js');
const LIFTS = { 'Romanian deadlift': 100, 'Leg press (feet low)': 150, 'Incline press machine (30 deg)': 60, 'Chest-supported machine row (elbows wide)': 55 };
const logW = (D, w, add, rir) => Object.entries(LIFTS).forEach(([n, kg]) => { const v = D.log.find(r => r[0] === String(w) && r[26] === n); if (!v) return; while (v.length < 48) v.push('');
  v[7] = String(kg + add); v[8] = '10'; v[9] = String(rir); v[10] = '9'; v[11] = String(rir); v[22] = '2'; });
const mut = D => { logW(D, 1, 0, 3); logW(D, 2, 5, 2); logW(D, 3, 10, 1);
  // an earlier block: its Romanian deadlift was heavier than this block's week 1
  const old = D.log.filter(r => r[0] === '1').map(r => { const v = r.slice(); while (v.length < 48) v.push(''); return v; });
  old.forEach(v => { if (LIFTS[v[26]]) { v[7] = String(LIFTS[v[26]] + 20); v[8] = '8'; v[9] = '2'; v[22] = '1'; } });
  D.hist = [{ n: 1, start: '2025-06-02', log: old.filter(v => LIFTS[v[26]]) }]; };
(async () => {
  const h = await open({ now: '2026-12-30T09:00:00', hash: '#progress/strength', mut });
  await h.page.waitForFunction(() => document.querySelector('.stybest'), null, { timeout: 15000 }).catch(() => {});
  const txt = sel => h.page.locator(sel).first().innerText().catch(() => '');
  const yb = await txt('.stybest'), ef = await txt('.steff'), mo = await txt('.stmon'), bl = await txt('.stbal'), bv = await txt('.stbvs');
  check('AF39 this year: card lists the logged lifts', /This year's bests/.test(yb) && /Romanian deadlift/.test(yb) && /110 kg × 10/.test(yb), yb.slice(0, 300));
  check('AF39 best ever: the earlier block\'s heavier RDL shows as best ever', /120 kg × 8/.test(yb), yb.slice(0, 400));
  check('AF56 effort: RIR by week 3 -> 2 -> 1', /How close to failure/.test(ef) && /\b3\b[\s\S]*\b2\b[\s\S]*\b1\b/.test(ef), ef.slice(0, 300));
  check('AF58 months: card shows hard sets by month', /Sets per muscle by month/.test(mo) && /Hamstrings/.test(mo), mo.slice(0, 300));
  check('AF43 balance: counts only, no ratio or warning words', /Push/.test(bl) && /Pull/.test(bl) && !/ratio|imbalance|injur|risk|posture/i.test(bl), bl.slice(0, 300));
  check('AF44 block against block: Block 1 vs this block', /Block 1/.test(bv) && /This block/.test(bv) && /Romanian deadlift/.test(bv), bv.slice(0, 300));
  // AF202: start new bests from today -> earlier sets no longer count for a new best, and the setting is saved
  const before = await h.ev('records().filter(r => r.kind === "best").length');
  await h.ev('document.querySelector("[data-act=bestfrom]").click()'); await h.page.waitForTimeout(300);
  const bf = await h.ev('settings.bestFrom'), yb2 = await txt('.stybest');
  check('AF202: button saves today as the bests-from date', bf === '2026-12-30' && /New bests count from 30 Dec/.test(yb2), [bf, yb2.slice(-260)]);
  const after = await h.ev('records().filter(r => r.kind === "best").length'), pr = await h.ev('rows.filter(x => loggedSets(x) && isPR(x)).length');
  check('AF202: no set before the date counts as a new best', after <= before && pr === 0, [before, after, pr]);
  await h.ev('settings.bestFrom = "2026-01-01"; saveSettings()');
  const pr2 = await h.ev('rows.filter(x => loggedSets(x) && isPR(x)).length');
  check('AF202: with an early date, bests are found again', pr2 > 0, pr2);
  // AF41: percent table on the exercise page
  await h.ev('exPage = "Romanian deadlift"; location.hash = "#plan/ex"'); await h.page.waitForTimeout(500);
  const ex = await txt('.expage');
  check('AF41: percent table on the exercise page', /Percent of your best estimate/i.test(ex) && /\b50\b/.test(ex), ex.slice(0, 200));
  check('no page errors', !h.errs.length, h.errs.slice(0, 3));
  await h.page.setViewportSize({ width: 320, height: 800 }); await h.ev('location.hash = "#progress/strength"'); await h.page.waitForTimeout(500);
  const wide = await h.ev('[...document.querySelectorAll(".stybest,.steff,.stmon,.stbal,.stbvs")].filter(e => e.getBoundingClientRect().right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 1).map(e => e.className)');
  check('320 px: no card wider than the screen', !wide.length, wide);
  await h.browser.close();
})();
