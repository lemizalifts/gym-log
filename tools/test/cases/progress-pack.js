/* AF build batch 1 (Kyle's yes marks on the 200-features page): Progress › Strength cards. AF39 this year's bests, AF202 fresh start
   for bests, AF56 effort trend, AF58 sets per muscle by month, AF43 balance of the week (counts only), AF44 block against block,
   AF41 percent table on the exercise page. */
const { open, check } = require('../lib.js');
const LIFTS = { 'Romanian deadlift': 100, 'Leg press (feet low)': 150, 'Incline press machine (30 deg)': 60, 'Chest-supported machine row (elbows wide)': 55 };
const logW = (D, w, add, rir) => Object.entries(LIFTS).forEach(([n, kg]) => { const v = D.log.find(r => r[0] === String(w) && r[26] === n); if (!v) return; while (v.length < 48) v.push('');
  v[7] = String(kg + add); v[8] = '10'; v[9] = String(rir); v[10] = '9'; v[11] = String(rir); v[22] = '2'; });
// this block starts 2026-12-14; week 4 (4-9 Jan 2027) gives 'this year' rows with now = 27 Jan 2027
// an assisted lift (less help = better): week 4 with 40 kg of help, week 5 with 20 kg; no RIR typed
const assist = (D, w, kg) => { const v = D.log.find(r => r[0] === String(w) && r[26] === 'Lat pulldown - neutral close grip'); while (v.length < 48) v.push('');
  v[26] = 'Assisted pull-up machine'; v[7] = String(kg); v[8] = '8'; v[9] = ''; v[22] = '1'; };
const mut = D => { logW(D, 1, 0, 3); logW(D, 2, 5, 2); logW(D, 3, 10, 1); logW(D, 4, 10, 1); assist(D, 4, 40); assist(D, 5, 20);
  // an earlier block: its Romanian deadlift was heavier than this block's week 1
  const old = D.log.filter(r => r[0] === '1').map(r => { const v = r.slice(); while (v.length < 48) v.push(''); return v; });
  old.forEach(v => { if (LIFTS[v[26]]) { v[7] = String(LIFTS[v[26]] + 20); v[8] = '8'; v[9] = '2'; v[22] = '1'; } });
  D.hist = [{ n: 1, start: '2025-06-02', log: old.filter(v => LIFTS[v[26]]) }]; };
(async () => {
  const h = await open({ now: '2027-01-27T09:00:00', hash: '#progress/strength', mut });
  await h.page.waitForFunction(() => document.querySelector('.stybest'), null, { timeout: 15000 }).catch(() => {});
  const txt = sel => h.page.locator(sel).first().innerText().catch(() => '');
  const yb = await txt('.stybest'), ef = await txt('.steff'), mo = await txt('.stmon'), bl = await txt('.stbal'), bv = await txt('.stbvs');
  check('AF39 this year: card lists the logged lifts', /This year's bests/.test(yb) && /Romanian deadlift/.test(yb) && /110 kg × 10/.test(yb), yb.slice(0, 300));
  check('AF39 best ever: the earlier block\'s heavier RDL shows as best ever, with its 2025 date', /Romanian deadlift\s*110 kg × 10\s*6 Jan\s*120 kg × 9\s*4 Jun 2025/.test(yb), yb.slice(0, 400));
  check('AF39 assisted lift: less help is the better set', /Assisted pull-up machine\s*20 kg × 8\s*12 Jan\s*This year/.test(yb), yb.slice(0, 900));
  check('AF56 effort: RIR by week 3 -> 2 -> 1', /How close to failure/.test(ef) && /\b3\b[\s\S]*\b2\b[\s\S]*\b1\b/.test(ef), ef.slice(0, 300));
  check('AF58 months: card shows hard sets by month', /Sets per muscle by month/.test(mo) && /Hamstrings/.test(mo), mo.slice(0, 300));
  check('AF43 balance: counts only, no ratio or warning words', /Push/.test(bl) && /Pull/.test(bl) && !/ratio|imbalance|injur|risk|posture/i.test(bl), bl.slice(0, 300));
  check('AF44 block against block: Block 1 vs this block', /Block 1/.test(bv) && /This block/.test(bv) && /Romanian deadlift/.test(bv), bv.slice(0, 300));
  // AF202: the earlier block (2025) holds heavier sets, so with no bests-from date nothing in this block is a new best.
  // From 1 Dec 2026 only this block counts: weeks 2 and 3 beat week 1 (4 lifts x 2), and the assisted lift's week 5 beats
  // week 4 (it is new in this block, so it is a best either way). From today nothing is left to beat.
  const cnt = async bf => h.ev(`(() => { ${bf ? `settings.bestFrom = "${bf}"` : "delete settings.bestFrom"}; vrMemo = null; return [records().filter(r => r.kind === "best").length, rows.filter(x => loggedSets(x) && isPR(x)).length]; })()`);
  const none = await cnt(null), dec = await cnt('2026-12-01');
  check('AF202 before: with no date, the heavier 2025 sets block every new best but the assisted lift\'s', none[0] === 1 && none[1] === 1, none);
  check('AF202 after: from 1 Dec 2026, weeks 2 and 3 are new bests (records and isPR), plus the assisted lift', dec[0] === 9 && dec[1] === 9, dec);
  await cnt(null); await h.ev('render()'); await h.page.waitForTimeout(200);
  await h.ev('document.querySelector("[data-act=bestfrom]").click()'); await h.page.waitForTimeout(300);
  const bf = await h.ev('settings.bestFrom'), saved = await h.ev('ls.get("gl.settings").bestFrom'), yb2 = await txt('.stybest');
  check('AF202: button saves today as the bests-from date', bf === '2027-01-27' && saved === bf && /New bests count from 27 Jan/.test(yb2), [bf, saved, yb2.slice(-260)]);
  const today = await h.ev('[records().filter(r => r.kind === "best").length, rows.filter(x => loggedSets(x) && isPR(x)).length]');
  check('AF202: from today, sets before the date keep the status they had (same as no date)', today[0] === none[0] && today[1] === none[1], [today, none]);
  const jan12 = await cnt('2027-01-12');
  check('AF202: from 12 Jan, the assisted set that day has no earlier set to beat, so it is not a new best', jan12[0] === 0 && jan12[1] === 0, jan12);
  await cnt('2027-01-27'); await h.ev('render()'); await h.page.waitForTimeout(200);
  await h.ev('document.querySelector("[data-act=bestfrom]").click()'); await h.page.waitForTimeout(300);
  check('AF202: "Count all bests again" clears the date', await h.ev('settings.bestFrom === undefined && ls.get("gl.settings").bestFrom === undefined'), await h.ev('settings.bestFrom'));
  // AF41: percent table on the exercise page
  await h.ev('exPage = "Romanian deadlift"; location.hash = "#plan/ex"'); await h.page.waitForTimeout(500);
  const ex = await txt('.expage');
  check('AF41: percent table on the exercise page', /Percent of your best estimate/i.test(ex) && /\b50\b/.test(ex), ex.slice(0, 200));
  check('no page errors', !h.errs.length, h.errs.slice(0, 3));
  // 320 px: every new card on its own tab; no part of it reaches past the card's edge, and no table needs side scrolling
  // (a card's scrollWidth counts its clipped corner decoration, .card::after at right:-10px, so the parts are measured instead)
  await h.page.setViewportSize({ width: 320, height: 800 }); await h.ev('location.hash = "#progress/strength"'); await h.page.waitForTimeout(500);
  const wide = [];
  for (const t of ['records', 'lifts', 'totals']) {
    await h.ev(`document.querySelector('[data-sttabs] button[data-v=${t}]').click()`); await h.page.waitForTimeout(300);
    wide.push(...await h.ev(`[...document.querySelectorAll(".stybest,.steff,.stmon,.stbal,.stbvs")].filter(c => c.offsetWidth).flatMap(c => { const r = c.getBoundingClientRect();
      return (r.right > innerWidth ? [c.className] : []).concat([...c.querySelectorAll("*")].filter(e => e.getBoundingClientRect().right > r.right + 0.5 || (e.matches(".stx") && e.scrollWidth > e.clientWidth + 1)).map(e => c.className + " > " + e.tagName)); })`));
  }
  const shown = await h.ev('[".stybest",".steff",".stmon",".stbal",".stbvs"].filter(s => document.querySelector(s))');
  check('320 px: all 5 new cards render and nothing in them is wider than the card', shown.length === 5 && !wide.length, [shown, wide]);
  await h.browser.close();
  // a pull-up with no added weight: the body is the load, so more reps is the better set (0 kg x 12 stayed above 0 kg x 15)
  const pull = (D, w, reps) => { assist(D, w, 0); const v = D.log.find(r => r[0] === String(w) && r[26] === 'Assisted pull-up machine'); v[26] = 'Pull-up'; v[8] = String(reps); };
  const g = await open({ now: '2027-01-27T09:00:00', hash: '#progress/strength', mut: D => { pull(D, 4, 12); pull(D, 5, 15); } });
  await g.page.waitForFunction(() => document.querySelector('.stybest'), null, { timeout: 15000 }).catch(() => {});
  const pu = await g.page.locator('.stybest').first().innerText().catch(() => '');
  check('AF39 pull-up at 0 kg: the best set is the one with the most reps', /Pull-up\s*0 kg × 15/.test(pu), pu.slice(0, 300));
  await g.browser.close();
})();
