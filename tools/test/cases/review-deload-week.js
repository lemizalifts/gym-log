// Coach audit 22 Dec: the review of a deload week. The sheet's SUGGESTED cell for week 9 says "Deload week": it names the
// week that just ended, it is not a suggestion for the next week. The app read it as DELOAD, so the 04:00 auto-apply,
// "Accept all" and the blue outline all set a second deload week (week 10) in a row. Recovery Encyclopedia 23.1: one
// deload week, then back to the normal plan; Periodisation Models Part 3.3: the deload ends the block's cycle.
const { open, check, until } = require('../lib.js');
const fill = v => { while (v.length < 47) v.push(''); v[7] = '40'; [['10', '2'], ['9', '1']].forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = '40'; }); };
const rev = D => { while (D.review.length < 11) D.review.push([]); const r = D.review[9]; while (r.length < 70) r.push(''); r[0] = '9'; [53, 58, 63, 65].forEach(c => { r[c] = 'Deload week'; }); };
const mut = D => { D.log.forEach(r => { if (r[0] === '9') fill(r); }); rev(D); };
const ready = async h => { await h.ev('setTab = true; render(); 1'); return h; };
const wr = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || [])).map(d => d.range + '=' + d.values[0][0]);
(async () => {
  // Monday of week 10, 05:00, the week 9 review left blank
  let h = await ready(await open({ now: '2027-02-15T05:00:00', hash: '#today', token: true, mut })); await h.page.waitForTimeout(800);
  let w = wr(h);
  check('04:00 auto-apply after the deload week writes no DELOAD for week 10', !w.some(x => /=DELOAD$/.test(x)), w);
  check('the suggestion for every group after the deload week is HOLD (outline and Accept all read it)', await h.ev(`reviewGroups().map((_, k) => sugOf(9, k)).every(s => /^HOLD/.test(s))`), await h.ev(`reviewGroups().map((_, k) => sugOf(9, k))`));
  await h.page.waitForTimeout(300);
  const n0 = h.writes.length;
  await h.ev(`location.hash = "#progress/review"; 1`); await h.page.waitForTimeout(300); await h.ev(`pWeek = 9; render(); 1`); await until(h, 'document.querySelector("[data-act=acceptall]")'); await h.page.waitForTimeout(400);
  check('"Accept all" button is on the review page', await h.ev(`!!document.querySelector('[data-act=acceptall]')`));
  await h.page.evaluate(() => document.querySelector('[data-act=acceptall]').click()); await h.page.waitForTimeout(600);
  w = wr({ writes: h.writes.slice(n0) }).filter(x => /Weekly Review/.test(x));
  check('"Accept all" on the deload week review writes HOLD, no DELOAD', w.length === 4 && !w.some(x => /=DELOAD$/.test(x)), w);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // a deload week the person accepted in the review (R7, week 6): its lower numbers must not turn into CUT for week 7
  h = await ready(await open({ now: '2027-01-25T05:00:00', hash: '#today', token: true, settings: { deloadW: [6] }, mut: D => { D.log.forEach(r => { if (r[0] === '6') fill(r); }); while (D.review.length < 8) D.review.push([]); const r = D.review[6]; while (r.length < 70) r.push(''); r[0] = '6'; [53, 58, 63, 65].forEach(c => { r[c] = 'CUT'; }); } })); await h.page.waitForTimeout(800);
  w = wr(h);
  check('after an accepted deload week the 04:00 apply writes HOLD, not CUT', w.length && w.every(x => /=HOLD$/.test(x)), w);
  check('no errors (accepted deload)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // joint pain 6+ in the deload week still cuts the muscle groups
  h = await ready(await open({ now: '2027-02-15T05:00:00', hash: '#today', token: true, mut: D => { mut(D); D.review[9][22] = '7'; } })); await h.page.waitForTimeout(800);
  check('joint pain 6+ in the deload week: the 3 muscle groups and Everything else still get CUT', await h.ev(`reviewGroups().map((_, k) => sugOf(9, k)).filter(s => s === "CUT").length`) === 4, await h.ev(`reviewGroups().map((_, k) => sugOf(9, k))`));
  await h.browser.close();
  // a group set to DELOAD in the week 5 review = a Chest deload in week 6: its review must not CUT Chest for week 7
  h = await ready(await open({ now: '2027-01-25T05:00:00', hash: '#today', token: true, mut: D => { D.log.forEach(r => { const w = +r[0]; if (w > 0 && w < 7) { fill(r); const kg = String([50, 50, 50, 50, 46, 42][w - 1]); r[7] = r[29] = r[30] = kg; } }); while (D.review.length < 8) D.review.push([]); [5, 6].forEach(k => { const r = D.review[k]; while (r.length < 70) r.push(''); r[0] = String(k); }); D.review[5][54] = 'DELOAD'; D.review[6][53] = 'CUT'; D.review[6][58] = 'CUT'; } })); await h.page.waitForTimeout(800);
  w = wr(h);
  check('a group deloaded from the review buttons gets HOLD after it, other groups keep their CUT', w.includes("'Weekly Review'!BC13=HOLD") && w.includes("'Weekly Review'!BH13=CUT"), w);
  await h.browser.close();
})();
