// D20 (Kyle 18 Dec 21:33, Yes): a Sunday review not done by 04:00 on the first day of the next block week gets the plan's
// suggestions applied for the groups with no decision. Once per week, only the week just ended, only if that week was trained.
const { open, check, until } = require('../lib.js');
const fill = v => { while (v.length < 47) v.push(''); v[7] = '40'; [['10', '2'], ['9', '1']].forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = '40'; }); };
const rev = (D, dec) => { while (D.review.length < 3) D.review.push([]); const r = D.review[1]; while (r.length < 60) r.push(''); r[0] = '1'; r[53] = 'ADD'; r[58] = 'HOLD'; if (dec) r[54] = dec; };
const mut = dec => D => { D.log.forEach(r => { if (r[0] === '1') fill(r); }); rev(D, dec); };
// the app waits until the sheet's App settings tab is read (another phone may have applied the week); the harness has no sheet, so mark it read
const ready = async h => { await h.ev('setTab = true; render(); 1'); return h; };
const wr = h => h.writes.map(w => { try { return JSON.parse(w); } catch (_) { return {}; } }).flatMap(j => (j.data || [])).map(d => d.range + '=' + d.values[0][0]);
(async () => {
  // before 04:00 Monday: nothing happens
  let h = await ready(await open({ now: '2026-12-21T03:30:00', hash: '#today', token: true, mut: mut('') })); await h.page.waitForTimeout(600);
  check('before 04:00 on Monday nothing is applied', wr(h).length === 0 && await h.ev(`rv(1, "BB") === "ADD" && rv(1, "BC") === ""`), wr(h));
  await h.browser.close();
  // after 04:00, no decisions: both suggestions applied, once
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut('') })); await h.page.waitForTimeout(800);
  let w = wr(h);
  check('after 04:00 the suggestions are written for the groups with no decision', w.includes("'Weekly Review'!BC8=ADD") && w.includes("'Weekly Review'!BH8=HOLD"), w);
  const n = w.length; await h.ev(`render(); 1`); await h.page.waitForTimeout(400);
  check('applied once (another render writes nothing more)', wr(h).length === n, wr(h).length);
  await h.ev(`location.hash = "#progress/review"; 1`); await h.page.waitForTimeout(300); await h.ev(`pWeek = 1; render(); 1`); await until(h, 'document.querySelector(".rvautol")'); await h.page.waitForTimeout(600);
  const t = await h.page.evaluate(() => (document.querySelector('.rvautol') || {}).textContent || '');
  check('the review says what was applied for you and that it can be changed', /Applied for you at 04:00/.test(t) && /ADD/.test(t) && /change them/.test(t), t);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // a decision already made is kept
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut('CUT') })); await h.page.waitForTimeout(800); w = wr(h);
  check('a group with a decision is left alone; the others still get theirs', !w.some(x => /BC8/.test(x)) && w.includes("'Weekly Review'!BH8=HOLD") && await h.ev(`rv(1, "BC") === "CUT"`), w);
  await h.browser.close();
  // week not trained: nothing applied
  h = await ready(await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: D => rev(D, '') })); await h.page.waitForTimeout(800);
  check('a week with no logged sets gets nothing applied', wr(h).length === 0, wr(h)); await h.browser.close();
  // the App settings read failed at open (setTab not known): a later refresh that finds the sheet unchanged reads the settings again, then applies
  h = await open({ now: '2026-12-21T05:00:00', hash: '#today', token: true, mut: mut('') }); await h.page.waitForTimeout(800);
  const before = wr(h).length;
  await h.ev(`sheetMod = async () => "m1"; ls.set("gl.mod", { [settings.sheetId]: "m1" }); D.at = Date.now(); lastWrite = 0; setTabFail = 1; loadSettingsTab = async () => { setTab = true; rvAuto(); }; 1`);
  const how = await h.ev(`loadAll(true)`); await h.page.waitForTimeout(800); w = wr(h);
  check('settings read failed at open: nothing applied, and the next unchanged-sheet refresh reads settings again and applies', before === 0 && how === 'same' && w.includes("'Weekly Review'!BC8=ADD"), { before, how, w });
  await h.browser.close();
})();
