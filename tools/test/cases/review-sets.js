// Coach audit 22 Dec (Kyle's pick: "Make them change the sets"). In a plan the app wrote, the Log's Sets cells are plain
// numbers, so a Sunday review ADD or CUT was saved and changed nothing. The app now works the sets out from the decisions:
// ADD = 2 more sets a week for that muscle from the next week on (Hypertrophy Encyclopedia Part 7, Periodisation PZ6),
// CUT = three quarters of the sets for the next week only (the template's own rule). A sheet whose Log has the template's
// formulas already does this itself and is left alone. Nothing is written to the Log for a decision.
const { open, check } = require('../lib.js'); const F = require('../fakesheet.js');
const FIXED = { 'gl.setsfx': { k: 'x|2026-12-14', fixed: true } };
const dec = (w, col, v) => `(() => { while (D.review.length <= ${w}) D.review.push([]); const r = D.review[${w}]; while (r.length < 70) r.push(""); r[colIdx("${col}")] = "${v}"; digest(); })()`;
// sets of one week as [row, day, review slot, sets shown, sets in the sheet]
// the review group of a row, worked out here and not by the app's own helper: the first review muscle the lift trains directly, or its main muscle group, else 3
const SLOT = `(x => { const e = (D.lib || []).find(v => v && v[0] === x.plain), c = e ? libCredOf(e) : null, m = reviewMuscles(); let k = c ? m.findIndex(g => pbGcred(c, g) >= 1) : -1; if (k < 0) k = m.indexOf(exInfo(x).group); return k < 0 ? 3 : k; })`;
const WEEK = w => `rows.filter(x => x.week === ${w} && !x.added).map(x => [x.r, x.day, ${SLOT}(x), x.sets, parseInt(D.log[x.r - 5][3]) || 0])`;
const sum = (rs, k, c) => rs.filter(v => v[2] === k).reduce((a, v) => a + v[c], 0);
(async () => {
  let h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED }); await h.page.waitForTimeout(400);
  const base = await h.ev(WEEK(4));
  check('no decision: every row shows the plan\'s own sets', base.every(v => v[3] === v[4]), base.filter(v => v[3] !== v[4]));
  await h.ev(dec(3, 'BC', 'ADD'));
  let w4 = await h.ev(WEEK(4)), up = w4.filter(v => v[3] !== v[4]);
  check('ADD for Chest in the week 3 review: week 4 has 2 more Chest sets, 1 each on 2 lifts on different days', sum(w4, 0, 3) === sum(w4, 0, 4) + 2 && up.length === 2 && up.every(v => v[2] === 0 && v[3] === v[4] + 1) && up[0][1] !== up[1][1], up);
  const later = await h.ev(`[3, 5, 8, 9].map(w => ${WEEK('w')}.filter(v => v[2] === 0).reduce((a, v) => a + v[3] - v[4], 0))`);
  check('the ADD stays for the later weeks, and does not touch week 3 or the deload week', JSON.stringify(later) === '[0,2,2,0]', later);
  await h.ev(dec(3, 'BC', '') + '; ' + dec(3, 'BH', 'CUT'));
  w4 = await h.ev(WEEK(4)); const w5 = await h.ev(WEEK(5));
  check('CUT for Quads: three quarters of each Quads lift in week 4, the other groups as planned', w4.filter(v => v[2] === 1).length > 0 && w4.every(v => v[3] === (v[2] === 1 ? Math.max(1, Math.round(v[4] * 0.75)) : v[4])), w4.filter(v => v[2] === 1));
  check('the CUT lasts one week', w5.every(v => v[3] === v[4]), w5.filter(v => v[3] !== v[4]));
  await h.ev(dec(3, 'BH', '') + '; ' + dec(3, 'BO', 'ADD'));
  const el = await h.ev(`(() => { const rs = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 3), ms = [...new Set(rs.map(x => exInfo(x).group))]; return ms.map(m => rs.filter(x => exInfo(x).group === m).reduce((a, x) => a + x.sets - (parseInt(D.log[x.r - 5][3]) || 0), 0)); })()`);
  check('ADD for Everything else: 1 more set for each muscle in it', el.length > 1 && el.every(v => v === 1), el);
  await h.ev(dec(3, 'BO', '') + '; ' + [2, 3, 4, 5, 6].map(w => dec(w, 'BC', 'ADD')).join('; '));
  const w8 = await h.ev(WEEK(8));
  check('5 ADDs count as 3 steps (6 sets), and no lift goes past 5 sets', sum(w8, 0, 3) - sum(w8, 0, 4) === 6 && w8.every(v => v[3] <= 5), [sum(w8, 0, 4), sum(w8, 0, 3)]);
  const w4b = await h.ev(WEEK(4)), up5 = w4b.filter(v => v[2] === 0 && v[3] !== v[4]);
  check('the second ADD goes to other lifts than the first', up5.length === 4 && up5.every(v => v[3] === v[4] + 1), up5);
  // the plan check's limit: no ADD past 35 sets a week for one muscle
  const cap = await h.ev(`(() => { const rs = rows.filter(x => x.week === 8 && !x.added && ${SLOT}(x) === 0), keep = rs.map(x => D.log[x.r - 5][3]); rs.forEach(x => { D.log[x.r - 5][3] = "5"; }); digest(); const tot = rows.filter(x => x.week === 8 && !x.added && ${SLOT}(x) === 0).reduce((a, x) => a + x.sets, 0); rs.forEach((x, i) => { D.log[x.r - 5][3] = keep[i]; }); digest(); return [rs.length * 5, tot]; })()`);
  check('no ADD past 35 sets a week for one muscle', cap[0] >= 35 && cap[1] === cap[0], cap);
  check('a decision writes nothing to the Log', !h.writes.some(w => /Log!D/.test(w)), h.writes.filter(w => /Log!D/.test(w)).length);
  await h.ev([2, 3, 4, 5, 6].map(w => dec(w, 'BC', '')).join('; '));

  // "Add a set" and "Remove a set" on a row that a decision moved: the card shows what was asked, the sheet keeps the plan's number
  await h.ev(dec(3, 'BC', 'ADD'));
  const a = await h.ev(`(() => { const raw = y => parseInt(D.log[y.r - 5][3]), r = (rows.find(y => y.week === 4 && y.sets === raw(y) + 1) || {}).r; if (!r) return { now: [] }; let x = rows.find(y => y.r === r); const was = [x.sets, raw(x)]; setPlan(x, x.sets + 1 > 5 ? x.sets - 1 : x.sets + 1); digest(); x = rows.find(y => y.r === r); return { r: x.r, was, now: [x.sets, parseInt(D.log[x.r - 5][3])], want: was[0] + 1 > 5 ? was[0] - 1 : was[0] + 1 }; })()`); await h.page.waitForTimeout(300);
  const wr = h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => j.data || []).filter(d => d.range === 'Log!D' + a.r).map(d => d.values[0][0]);
  check('a set added by hand on a row with an ADD: the card shows it, the sheet gets the plan number', a.now[0] === a.want && a.now[1] === a.want - 1 && wr[wr.length - 1] === a.want - 1, [a, wr]);
  // found in review: a set removed by hand from a 5-set lift must stay removed (the ADD may move to it, the card still shows 4)
  const hand = await h.ev(`(() => { const r = (rows.find(y => y.week === 4 && ${SLOT}(y) === 0 && y.sets === 5 && parseInt(D.log[y.r - 5][3]) === 5) || {}).r; if (!r) return null; setPlan(rows.find(y => y.r === r), 4); digest(); const t = y => rows.filter(z => z.week === 4 && !z.added && ${SLOT}(z) === 0).reduce((a, z) => a + y(z), 0); return [rows.find(y => y.r === r).sets, t(z => z.sets) - t(z => parseInt(D.log[z.r - 5][3]))]; })()`);
  check('a set removed by hand from a 5-set lift stays removed after the next load, and the muscle keeps its 2 added sets', hand === null || (hand[0] === 4 && hand[1] === 2), hand);
  await h.ev(dec(3, 'BC', ''));
  // CUT on 2-set lifts: rounding alone would change nothing (three quarters of 2 rounds back to 2)
  const two = await h.ev(`(() => { const rs = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 2), keep = rs.map(x => D.log[x.r - 5][3]); rs.forEach(x => { D.log[x.r - 5][3] = "2"; }); ${dec(3, 'BM', 'CUT')}; const out = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 2).map(x => x.sets); rs.forEach((x, i) => { D.log[x.r - 5][3] = keep[i]; }); ${dec(3, 'BM', '')}; return out; })()`), t2 = two.reduce((a, v) => a + v, 0);
  check('CUT on a muscle with only 2-set lifts takes it to 80% or less, no lift under 1 set', two.length > 1 && t2 <= Math.round(two.length * 2 * 0.8) && t2 >= two.length * 2 * 0.6 && two.every(v => v >= 1), two);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // found in review: weeks 4 and 5 are done and logged; an ADD saved later for week 3 must not make them look unfinished
  h = await open({ now: '2027-01-19T09:00:00', hash: '#train', token: true, ls: FIXED, mut: D => D.log.forEach(r => { if (r[0] === '4' || r[0] === '5') { const n = parseInt(r[3]) || 0; r[7] = '40'; for (let k = 0; k < n; k++) { r[8 + 2 * k] = '8'; r[9 + 2 * k] = '1'; } } }) }); await h.page.waitForTimeout(400);
  const past = await h.ev(`(() => { ${dec(3, 'BC', 'ADD')}; return [4, 5, 6].map(w => rows.filter(x => x.week === w && !x.added && ${SLOT}(x) === 0).map(x => [x.sets, loggedSets(x), parseInt(D.log[x.r - 5][3])])); })()`);
  check('an ADD saved later leaves finished weeks finished, and still counts from this week on', past[0].concat(past[1]).every(v => v[0] <= v[1]) && past[2].reduce((a, v) => a + v[0] - v[2], 0) === 2, past.map(w => w.filter(v => v[0] !== v[2])));
  await h.browser.close();

  // the buttons on the review page
  h = await open({ now: '2027-01-04T09:00:00', hash: '#progress/review', token: true, ls: FIXED, mut: D => { while (D.review.length <= 3) D.review.push([]); const r = D.review[3]; while (r.length < 70) r.push(''); r[0] = '3'; [53, 58, 63].forEach(c => { r[c] = 'HOLD'; }); } }); await h.page.waitForTimeout(400);
  await h.ev('pWeek = 3; render(); 1'); await h.page.waitForTimeout(300);
  const tap = () => h.page.evaluate(() => document.querySelector('.dec[data-dec=BM] button[data-v=ADD]').click());
  await tap(); await h.page.waitForTimeout(400); let b4 = await h.ev(WEEK(4));
  check('tap ADD for Back on the review page: week 4 has 2 more Back sets', sum(b4, 2, 3) === sum(b4, 2, 4) + 2, [sum(b4, 2, 4), sum(b4, 2, 3)]);
  await tap(); await h.page.waitForTimeout(400); b4 = await h.ev(WEEK(4));
  check('tap ADD again to clear it: the sets go back', b4.every(v => v[3] === v[4]), b4.filter(v => v[3] !== v[4]));
  await h.ev(`D.review[3][colIdx("BB")] = "ADD"; render(); 1`); await h.page.evaluate(() => document.querySelector('[data-act=acceptall]').click()); await h.page.waitForTimeout(400); b4 = await h.ev(WEEK(4));
  check('"Accept all suggestions" with ADD suggested for Chest: week 4 has 2 more Chest sets', sum(b4, 0, 3) === sum(b4, 0, 4) + 2 && sum(b4, 2, 3) === sum(b4, 2, 4), [sum(b4, 0, 4), sum(b4, 0, 3)]);
  check('no errors (review page)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the 04:00 step: week 3's review was left blank with ADD suggested for Quads; on Monday 05:00 it is applied and counts at once
  h = await open({ now: '2027-01-04T05:00:00', hash: '#today', token: true, ls: FIXED, mut: D => { while (D.review.length <= 3) D.review.push([]); const r = D.review[3]; while (r.length < 70) r.push(''); r[0] = '3'; r[58] = 'ADD'; D.log.forEach(v => { if (v[0] === '3') { v[7] = '40'; v[8] = '8'; v[9] = '1'; } }); } }); await h.ev('setTab = true; render(); 1'); await h.page.waitForTimeout(900);
  const au = await h.ev(`[rv(3, "BH"), ${WEEK(4)}.filter(v => v[2] === 1).reduce((a, v) => a + v[3] - v[4], 0)]`);
  check('the 04:00 step applies the suggested ADD and week 4 has 2 more Quads sets', au[0] === 'ADD' && au[1] === 2, au); await h.browser.close();

  // a sheet with the template's formulas (or one not checked yet) is left alone: its own formulas move the sets
  for (const [name, lsv] of [['formulas in the Log', { 'gl.setsfx': { k: 'x|2026-12-14', fixed: false } }], ['not checked yet', {}], ['checked for another block', { 'gl.setsfx': { k: 'x|2026-09-07', fixed: true } }]]) {
    h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: lsv }); await h.page.waitForTimeout(300);
    await h.ev(dec(3, 'BC', 'ADD') + '; ' + dec(3, 'BH', 'CUT')); const v = await h.ev(WEEK(4));
    check('sheet with ' + name + ': the app changes no sets', v.every(z => z[3] === z[4]), v.filter(z => z[3] !== z[4])); await h.browser.close();
  }

  // the app finds out which kind of sheet it has: one read of the Sets column as typed
  for (const formula of [false, true]) {
    const D0 = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'seed.json'))); while (D0.review.length <= 3) D0.review.push([]); while (D0.review[3].length < 70) D0.review[3].push(''); D0.review[3][54] = 'ADD';
    const sheet = F.make(D0); if (formula) sheet.set('Log', 60, 3, '=IF(Stages!$F$5="DELOAD",2,3)');
    h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, google: sheet.handler, mut: D => { D.review = D0.review; } }); await h.page.waitForTimeout(1500);
    const got = await h.ev(`[ls.get("gl.setsfx", null), ${WEEK(4)}.filter(v => v[2] === 0).reduce((a, v) => a + v[3] - v[4], 0)]`);
    check(formula ? 'a formula in the Sets column: the sheet is left alone' : 'plain numbers in the Sets column: the saved ADD now counts', formula ? got[0] && got[0].fixed === false && got[1] === 0 : got[0] && got[0].fixed === true && got[1] === 2, got);
    check('one read of the Sets column per session', sheet.reads.filter(r => r.join().includes('Log!D5:D398')).length === 1, sheet.reads.filter(r => r.join().includes('Log!D5')).length);
    check('no errors (' + (formula ? 'formula' : 'fixed') + ' sheet)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
