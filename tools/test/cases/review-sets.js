// Coach audit 22 Dec (Kyle's pick: "Make them change the sets"). In a plan the app wrote, the Log's Sets cells are plain
// numbers, so a Sunday review ADD or CUT was saved and changed nothing. The app now works the sets out from the decisions:
// ADD = 2 more sets a week for that muscle from the next week on (Hypertrophy Encyclopedia Part 7, Periodisation PZ6),
// CUT = three quarters of the sets for the next week only (the template's own rule). A sheet whose Log has the template's
// formulas already does this itself and is left alone, and so is an imported plan. Nothing is written to the Log for a decision.
const { open, check } = require('../lib.js'); const F = require('../fakesheet.js');
const APP = { revSets: { app: true, from: 1, sid: 'x' } };   // the block builder wrote this plan
const FIXED = { 'gl.setsfx': { k: 'x|2026-12-14', fixed: true } };
const dec = (w, col, v) => `(() => { while (D.review.length <= ${w}) D.review.push([]); const r = D.review[${w}]; while (r.length < 70) r.push(""); r[colIdx("${col}")] = "${v}"; digest(); })()`;
// sets of one week as [row, day, review slot, sets shown, sets in the sheet]
// the review group of a row, worked out here and not by the app's own helper: the first review muscle the lift trains directly, or its main muscle group, else 3
const SLOT = `(x => { const e = (D.lib || []).find(v => v && v[0] === x.plain), c = e ? libCredOf(e) : null, m = reviewMuscles(); let k = c ? m.findIndex(g => pbGcred(c, g) >= 1) : -1; if (k < 0) k = m.indexOf(exInfo(x).group); return k < 0 ? 3 : k; })`;
const WEEK = w => `rows.filter(x => x.week === ${w} && !x.added).map(x => [x.r, x.day, ${SLOT}(x), x.sets, parseInt(D.log[x.r - 5][3]) || 0])`;
const sum = (rs, k, c) => rs.filter(v => v[2] === k).reduce((a, v) => a + v[c], 0);
(async () => {
  let h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED, settings: APP }); await h.page.waitForTimeout(400);
  const base = await h.ev(WEEK(4));
  check('no decision: every row shows the plan\'s own sets', base.every(v => v[3] === v[4]), base.filter(v => v[3] !== v[4]));
  await h.ev(dec(3, 'BC', 'ADD'));
  let w4 = await h.ev(WEEK(4)), up = w4.filter(v => v[3] !== v[4]);
  check('ADD for Chest in the week 3 review: week 4 has 2 more Chest sets, 1 each on 2 lifts on different days', sum(w4, 0, 3) === sum(w4, 0, 4) + 2 && up.length === 2 && up.every(v => v[2] === 0 && v[3] === v[4] + 1) && up[0][1] !== up[1][1], up);
  // Train itself, not only the numbers: a card with a moved lift must draw
  const train = d => h.ev(`(() => { location.hash = "#train"; week = 4; day = ${JSON.stringify(d)}; curEx = slides(dayRows(week, day)).findIndex(s => [].concat(s).some(x => x.setsPlan != null)); try { render(); } catch (e) { return String(e); } return [document.querySelectorAll('#view [data-a=reps]').length > 0, document.querySelectorAll('#view [data-a=setmore]').length > 0]; })()`);
  let tr;
  const later = await h.ev(`[3, 5, 8, 9].map(w => ${WEEK('w')}.filter(v => v[2] === 0).reduce((a, v) => a + v[3] - v[4], 0))`);
  check('the ADD stays for the later weeks, and does not touch week 3 or the deload week', JSON.stringify(later) === '[0,2,2,0]', later);
  await h.ev(dec(3, 'BC', '') + '; ' + dec(3, 'BH', 'CUT'));
  w4 = await h.ev(WEEK(4)); const w5 = await h.ev(WEEK(5));
  check('CUT for Quads: three quarters of the Quads sets in week 4, at most 1 off a lift, the other groups as planned', sum(w4, 1, 4) > 3 && sum(w4, 1, 3) === Math.round(sum(w4, 1, 4) * 0.75) && w4.every(v => v[2] === 1 ? v[4] - v[3] <= 1 && v[3] >= 1 : v[3] === v[4]), w4.filter(v => v[2] === 1));
  tr = await train((w4.find(v => v[3] !== v[4]) || [])[1]); check('Train opens on a day where CUT moved a lift', String(tr) === 'true,true', tr);
  check('the CUT lasts one week', w5.every(v => v[3] === v[4]), w5.filter(v => v[3] !== v[4]));
  await h.ev(dec(3, 'BH', '') + '; ' + dec(3, 'BO', 'ADD'));
  const el = await h.ev(`(() => { const rs = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 3), ms = [...new Set(rs.map(x => exInfo(x).group))]; return ms.map(m => rs.filter(x => exInfo(x).group === m).reduce((a, x) => a + x.sets - (parseInt(D.log[x.r - 5][3]) || 0), 0)); })()`);
  check('ADD for Everything else: 1 more set for each muscle in it', el.length > 1 && el.every(v => v === 1), el);
  tr = await train(await h.ev(`rows.find(x => x.week === 4 && x.setsPlan != null && x.sets < REPS.length).day`)); check('Train opens on a day where ADD moved a lift, with its set rows and "Add a set"', String(tr) === 'true,true', tr);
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
  // the write leaves a little later than the tap: on a busy machine wait for it, not for the clock
  const wrOf = () => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => j.data || []).filter(d => d.range === 'Log!D' + a.r).map(d => d.values[0][0]);
  for (let i = 0; i < 100 && !wrOf().length; i++) await h.page.waitForTimeout(100);
  const wr = wrOf();
  check('a set added by hand on a row with an ADD: the card shows it, the sheet gets the plan number', a.now[0] === a.want && a.now[1] === a.want - 1 && wr[wr.length - 1] === a.want - 1, [a, wr]);
  // found in review: a set removed by hand from a 5-set lift must stay removed (the ADD may move to it, the card still shows 4)
  const hand = await h.ev(`(() => { const r = (rows.find(y => y.week === 4 && ${SLOT}(y) === 0 && y.sets === 5 && parseInt(D.log[y.r - 5][3]) === 5) || {}).r; if (!r) return null; setPlan(rows.find(y => y.r === r), 4); digest(); const t = y => rows.filter(z => z.week === 4 && !z.added && ${SLOT}(z) === 0).reduce((a, z) => a + y(z), 0); return [rows.find(y => y.r === r).sets, t(z => z.sets) - t(z => parseInt(D.log[z.r - 5][3]))]; })()`);
  check('a set removed by hand from a 5-set lift stays removed after the next load, and the muscle keeps its 2 added sets', hand === null || (hand[0] === 4 && hand[1] === 2), hand);
  await h.ev(dec(3, 'BC', ''));
  // CUT: as near to a quarter as whole sets allow, for every set count and number of lifts
  const cuts = await h.ev(`(() => { const all = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 0), keep = all.map(x => D.log[x.r - 5][3]), out = []; ${dec(3, 'BC', 'CUT')};
    for (const s of [1, 2, 3, 4, 5]) for (let n = 1; n <= all.length; n++) { all.forEach((x, i) => { D.log[x.r - 5][3] = i < n ? String(s) : "0"; }); digest(); const v = rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 0 && all.slice(0, n).some(y => y.r === x.r)).map(x => x.sets); out.push([s, n, v]); }
    all.forEach((x, i) => { D.log[x.r - 5][3] = keep[i]; }); ${dec(3, 'BC', '')}; return out; })()`);
  const far = cuts.filter(([s, n, v]) => { const t = s * n, sum = v.reduce((a, b) => a + b, 0), best = Math.max(n, Math.round(t * 0.75)); return sum !== best || v.some(z => z < 1 || z > s) || Math.max(...v) - Math.min(...v) > 1; });
  check('CUT takes the muscle to the whole number of sets nearest to 75%, spread over its lifts, no lift under 1 set', cuts.length > 20 && !far.length, far);
  const three = cuts.filter(([s, n]) => s === 3 && n > 1).map(([, n, v]) => 1 - v.reduce((a, b) => a + b, 0) / (3 * n)); check('CUT on 3-set lifts is never 33% when there are 2 or more of them', three.length > 1 && three.every(x => x > 0.15 && x < 0.3), three);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // found in review: weeks 4 and 5 are done and logged; an ADD saved later for week 3 must not make them look unfinished
  h = await open({ now: '2027-01-19T09:00:00', hash: '#train', token: true, ls: FIXED, settings: APP, mut: D => D.log.forEach(r => { if (r[0] === '4' || r[0] === '5') { const n = parseInt(r[3]) || 0; r[7] = '40'; for (let k = 0; k < n; k++) { r[8 + 2 * k] = '8'; r[9 + 2 * k] = '1'; } } }) }); await h.page.waitForTimeout(400);
  const past = await h.ev(`(() => { ${dec(3, 'BC', 'ADD')}; return [4, 5, 6].map(w => rows.filter(x => x.week === w && !x.added && ${SLOT}(x) === 0).map(x => [x.sets, loggedSets(x), parseInt(D.log[x.r - 5][3])])); })()`);
  check('an ADD saved later leaves finished weeks finished, and still counts from this week on', past[0].concat(past[1]).every(v => v[0] <= v[1]) && past[2].reduce((a, v) => a + v[0] - v[2], 0) === 2, past.map(w => w.filter(v => v[0] !== v[2])));
  await h.browser.close();

  // the buttons on the review page
  h = await open({ now: '2027-01-04T09:00:00', hash: '#progress/review', token: true, ls: FIXED, settings: APP, mut: D => { while (D.review.length <= 3) D.review.push([]); const r = D.review[3]; while (r.length < 70) r.push(''); r[0] = '3'; [53, 58, 63].forEach(c => { r[c] = 'HOLD'; }); } }); await h.page.waitForTimeout(400);
  await h.ev('pWeek = 3; render(); 1'); await h.page.waitForTimeout(300);
  const tap = () => h.page.evaluate(() => document.querySelector('.dec[data-dec=BM] button[data-v=ADD]').click());
  await tap(); await h.page.waitForTimeout(400); let b4 = await h.ev(WEEK(4));
  check('tap ADD for Back on the review page: week 4 has 2 more Back sets', sum(b4, 2, 3) === sum(b4, 2, 4) + 2, [sum(b4, 2, 4), sum(b4, 2, 3)]);
  await tap(); await h.page.waitForTimeout(400); b4 = await h.ev(WEEK(4));
  check('tap ADD again to clear it: the sets go back', b4.every(v => v[3] === v[4]), b4.filter(v => v[3] !== v[4]));
  await h.ev(`rsApi.sug = (w, k) => k ? "HOLD" : "ADD"; render(); 1`); await h.page.evaluate(() => document.querySelector('[data-act=acceptall]').click()); await h.page.waitForTimeout(400); b4 = await h.ev(WEEK(4));
  check('"Accept all suggestions" with ADD suggested for Chest: week 4 has 2 more Chest sets', sum(b4, 0, 3) === sum(b4, 0, 4) + 2 && sum(b4, 2, 3) === sum(b4, 2, 4), [sum(b4, 0, 4), sum(b4, 0, 3)]);
  check('no errors (review page)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the 04:00 step: week 3's review was left blank with ADD suggested for Quads; on Monday 05:00 it is applied and counts at once
  h = await open({ now: '2027-01-04T05:00:00', hash: '#today', token: true, ls: FIXED, settings: APP, mut: D => { while (D.review.length <= 3) D.review.push([]); const r = D.review[3]; while (r.length < 70) r.push(''); r[0] = '3'; r[58] = 'ADD'; D.log.forEach(v => { if (+v[0] > 0 && +v[0] < 4) { v[7] = String(37 + +v[0]); v[8] = '8'; v[9] = '1'; } }); } }); await h.ev('setTab = true; render(); 1'); await h.page.waitForTimeout(900);
  const au = await h.ev(`[rv(3, "BH"), ${WEEK(4)}.filter(v => v[2] === 1).reduce((a, v) => a + v[3] - v[4], 0)]`);
  check('the 04:00 step applies the suggested ADD and week 4 has 2 more Quads sets', au[0] === 'ADD' && au[1] === 2, au); await h.browser.close();

  // a sheet with the template's formulas (or one not checked yet) is left alone: its own formulas move the sets
  for (const [name, lsv] of [['formulas in the Log', { 'gl.setsfx': { k: 'x|2026-12-14', fixed: false } }], ['not checked yet', {}], ['checked for another block', { 'gl.setsfx': { k: 'x|2026-09-07', fixed: true } }]]) {
    h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: lsv, settings: APP }); await h.page.waitForTimeout(300);
    await h.ev(dec(3, 'BC', 'ADD') + '; ' + dec(3, 'BH', 'CUT')); const v = await h.ev(WEEK(4));
    check('sheet with ' + name + ': the app changes no sets', v.every(z => z[3] === z[4]), v.filter(z => z[3] !== z[4])); await h.browser.close();
  }

  // the app finds out which kind of sheet it has: one read of the Sets column as typed
  for (const formula of [false, true]) {
    const D0 = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'seed.json'))); while (D0.review.length <= 3) D0.review.push([]); while (D0.review[3].length < 70) D0.review[3].push(''); D0.review[3][54] = 'ADD';
    const sheet = F.make(D0); if (formula) sheet.set('Log', 60, 3, '=IF(Stages!$F$5="DELOAD",2,3)');
    h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, google: sheet.handler, settings: APP, mut: D => { D.review = D0.review; } }); await h.page.waitForTimeout(1500);
    const got = await h.ev(`[ls.get("gl.setsfx", null), ${WEEK(4)}.filter(v => v[2] === 0).reduce((a, v) => a + v[3] - v[4], 0)]`);
    check(formula ? 'a formula in the Sets column: the sheet is left alone' : 'plain numbers in the Sets column: the saved ADD now counts', formula ? got[0] && got[0].fixed === false && got[1] === 0 : got[0] && got[0].fixed === true && got[1] === 2, got);
    check('one read of the Sets column per session', sheet.reads.filter(r => r.join().includes('Log!D5:D398')).length === 1, sheet.reads.filter(r => r.join().includes('Log!D5')).length);
    check('no errors (' + (formula ? 'formula' : 'fixed') + ' sheet)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // only a plan of the block builder, and only a review saved after this rule arrived
  const W4 = `rows.filter(x => x.week === 4 && !x.added && ${SLOT}(x) === 0).reduce((a, x) => a + x.sets - (parseInt(D.log[x.r - 5][3]) || 0), 0)`;
  h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED, settings: { revSets: { app: false, from: 1, sid: 'x' } } }); await h.ev(dec(3, 'BC', 'ADD'));
  check('an imported plan keeps its own sets', await h.ev(W4) === 0, await h.ev(W4)); await h.browser.close();
  h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED, settings: { rvAutoW: 0 } }); await h.page.waitForTimeout(300); await h.ev('setTab = true; digest(); rvAuto()'); await h.ev(dec(3, 'BC', 'ADD'));
  { const got = { mark: await h.ev('settings.revSets || null'), adds: await h.ev(W4) }; check('a builder plan from before the update has no mark and keeps its sets until the next block', got.mark === null && got.adds === 0, got); await h.browser.close(); }

  // the phone changes to another sheet: the mark of the built plan does not count for the plan that is there, and it counts again back in its own sheet
  h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED, settings: APP });
  { const adds = async sid => { await h.ev(`settings.sheetId = '${sid}'; ls.set('gl.setsfx', { k: setsFxKey(), fixed: true }); 1`); await h.ev(dec(3, 'BC', 'ADD')); return h.ev(W4); }; const got = [await adds('x'), await adds('other'), await adds('x')];
    check('a mark from another sheet changes nothing', got.join() === '2,0,2' && !h.errs.length, got); await h.browser.close(); }

  // the real screens: a built plan and an imported plan, each saved with its own button; and a built plan that starts a new block
  const D1 = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'seed.json'))); const days = [['Push', ['Barbell bench press', 'Incline dumbbell press']], ['Pull', ['Pull-up', 'Seated cable row']], ['Legs', ['Leg press', 'Seated leg curl']]];
  for (const built of [true, false]) {
    const sheet = F.make(JSON.parse(JSON.stringify(D1))); h = await open({ now: '2026-12-14T09:00:00', hash: built ? '#plan/build' : '#plan/import', token: true, google: sheet.handler, settings: { sheetMode: 'own', sheetReady: true, revSets: { app: !built, from: 4 } } }); await h.page.waitForTimeout(1500); if (built) await h.page.waitForSelector('[data-act=pbbuild]', { timeout: 8000 });
    if (built) await h.page.evaluate(() => document.querySelector('[data-act=pbbuild]').click());
    else await h.ev(`imp = { plan: { weeks: Array.from({ length: 6 }, (_, i) => ({ w: i + 1, deload: false, sessions: ${JSON.stringify(days)}.map(([name, ex]) => ({ name, ex: ex.map(n => ({ name: n, sets: 3, reps: "8-10", rir: "2" })) })) })) }, msg: "" }; render(); 1`);
    await h.page.waitForTimeout(500); await h.page.evaluate(a => document.querySelector(`[data-act=${a}]`).click(), built ? 'pbuse' : 'impuse'); await h.page.waitForTimeout(3500);
    const m = await h.ev('settings.revSets'); await h.ev(['BC', 'BH', 'BM', 'BO'].map(c => dec(1, c, 'ADD')).join('; ')); const d = await h.ev('rows.filter(x => x.week === 2 && !x.added).reduce((a, x) => a + x.sets - (parseInt(D.log[x.r - 5][3]) || 0), 0)');
    check(built ? 'Use as my plan in the builder: marked as an app plan, ADD changes week 2' : 'an import: marked as not an app plan, ADD changes nothing', m && m.app === built && m.from === 1 && m.sid === await h.ev('settings.sheetId') && (built ? d >= 5 : d === 0) && !h.errs.length, { m, d, errs: h.errs.slice(0, 2) }); await h.browser.close();
  }
  // plan.js reaches review-sets.js: a sheet with the template's formulas, then a built plan in the same session, and the ADD counts at once
  const until = (p, f) => p.waitForFunction(f, null, { timeout: 15000 }).catch(() => {});
  { const sheet = F.make(JSON.parse(JSON.stringify(D1))), google = (r, u) => r.request().method() === 'GET' && u.searchParams.get('valueRenderOption') === 'FORMULA' && /Log!D5/.test(decodeURIComponent(u.href)) && !sheet.writes.some(w => (w || []).some(x => /^Log!A5:F/.test(x.range)))
      ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify({ valueRanges: [{ range: 'Log!D5:D398', values: Array.from({ length: 300 }, () => ['=X1']) }] }) }) : sheet.handler(r, u);
    h = await open({ now: '2026-12-14T09:00:00', hash: '#plan/build', token: true, google, settings: { sheetMode: 'own', sheetReady: true, dob: '1995-01-01', ageOk: { band: 'adult' } } });
    await h.page.waitForSelector('[data-act=pbbuild]', { timeout: 15000 }); await until(h.page, () => (JSON.parse(localStorage.getItem('gl.setsfx')) || {}).fixed === false); const was = await h.ev('ls.get("gl.setsfx", null)');
    await h.page.evaluate(() => document.querySelector('[data-act=pbbuild]').click()); await h.page.waitForSelector('[data-act=pbuse]', { timeout: 15000 }); await h.page.evaluate(() => document.querySelector('[data-act=pbuse]').click());
    await until(h.page, () => (JSON.parse(localStorage.getItem('gl.setsfx')) || {}).fixed === true); const is = await h.ev('ls.get("gl.setsfx", null)');
    let d = 0; for (let i = 0; i < 40 && d < 5; i++) { if (i) await h.page.waitForTimeout(250);   // the read after the save can still replace the review table: type the ADDs again
      await h.ev(['BC', 'BH', 'BM', 'BO'].map(c => dec(1, c, 'ADD')).join('; ')); d = await h.ev('rows.filter(x => x.week === 2 && !x.added).reduce((a, x) => a + x.sets - (parseInt(D.log[x.r - 5][3]) || 0), 0)'); }
    check('a built plan over a sheet with formulas: the ADD counts in the same session', was && was.fixed === false && is && is.fixed === true && d >= 5 && !h.errs.length, { was, is, d, errs: h.errs.slice(0, 2) }); await h.browser.close(); }
  // "Start a new block with this plan": a plan from the builder and a plan from a file stay apart until the block is written
  for (const built of [true, false]) {
    const D2 = JSON.parse(JSON.stringify(D1)), v1 = D2.log.find(v => v && v[0] === '1'); while (v1.length < 48) v1.push(''); v1[7] = '60'; v1[8] = '10'; v1[9] = '2';   // a logged set: the plan can only start a new block
    const sheet = F.make(D2); h = await open({ now: '2027-01-04T09:00:00', hash: '#plan/import', token: true, google: sheet.handler, settings: { sheetMode: 'own', sheetReady: true, dob: '1995-01-01', ageOk: { band: 'adult' }, revSets: { app: !built, from: 4 } } }); await until(h.page, () => !!document.querySelector('#view .card'));
    await h.ev(`imp = { plan: { weeks: Array.from({ length: 6 }, (_, i) => ({ w: i + 1, deload: false, sessions: ${JSON.stringify(days)}.map(([name, ex]) => ({ name, ex: ex.map(n => ({ name: n, sets: 3, reps: "8-10", rir: "2" })) })) })) }, msg: "", built: ${built} }; render(); 1`);
    await h.page.waitForSelector('[data-act=impnb]', { timeout: 15000 }); await h.page.evaluate(() => document.querySelector('[data-act=impnb]').click()); await h.page.waitForSelector('[data-act=nbgo]:not([disabled])', { timeout: 15000 });
    const b = await h.ev('nb.built'); check(`a new block from ${built ? 'a built plan' : 'a file'} knows where the plan comes from`, b === built && !h.errs.length, { b, errs: h.errs.slice(0, 2) }); 
    // the write lands but its answer is lost: the next read of the sheet settles it and sets the same mark
    const l = await h.ev(`(() => { ls.set('gl.nbPending', { sid: settings.sheetId, n: 1, built: ${built}, date: '2027-01-11', at: '2027-01-04', tops: [], oldStart: '2026-12-14', pd: 3 }); return [nbSettle([['Week 1 start', '2027-01-11']], []), settings.revSets]; })()`);
    check(`a new block from ${built ? 'a built plan' : 'a file'}, answer lost: the mark is right`, l[0] === true && l[1].app === built && l[1].from === 1 && !!l[1].sid, l); await h.browser.close();
  }
  // review-sets.js does not load the first time: the plan's own sets show, no error, and the next digest gets the file and the ADD counts
  let no = true; h = await open({ now: '2027-01-04T09:00:00', hash: '#train', token: true, ls: FIXED, settings: APP, route: page => page.route('**/review-sets.js*', r => no ? r.abort() : r.fallback()) }); await h.page.waitForTimeout(600); await h.ev(dec(3, 'BC', 'ADD')); await h.page.waitForTimeout(400);
  const x4 = await h.ev(WEEK(4)); no = false; await h.ev('digest()'); await h.page.waitForTimeout(800); const y4 = await h.ev(WEEK(4));
  check('the file fails once: plan sets show, then the ADD counts', x4.every(v => v[3] === v[4]) && sum(y4, 0, 3) === sum(y4, 0, 4) + 2 && !h.errs.length, { x: [sum(x4, 0, 3), sum(x4, 0, 4)], y: [sum(y4, 0, 3), sum(y4, 0, 4)], errs: h.errs.slice(0, 2) }); await h.browser.close();
})();
