// #364 (deep checks 21 Dec): the phone app stays open in the background while the PC starts a new block (new Week 1
// start, Log sets cleared). Back in front after a few minutes, the app must reload the sheet before it writes again;
// typed sets not saved yet must not be wiped by a reload.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', token: true });
  await h.page.waitForTimeout(500);
  const setup = `(() => { ensureGrid = ensureMarksCol = ensureEnjoyCol = ensureLastSetCol = ensureEq5Cols = async () => {};
    sheetMod = async () => "M-new-block"; ls.set("gl.mod", { [settings.sheetId]: "M-old" });
    const tr = tgtRow("Week 1 start"), t = D.targets.map(r => (r || []).slice()); t[tr - 1][1] = "2027-01-04";
    const log = D.log.map(r => (r || []).map((v, k) => k >= 7 && k <= 17 ? "" : v)), hd = []; hd[2] = "Exercise"; hd[7] = "Load"; hd[26] = "Plain name";
    const ans = { "Machines!A2:N200": D.mach, "Log!A5:AV700": log, "Program!A5:Q45": D.prog, "Targets!A1:B24": t, "Daily!A6:BP177": D.daily.map(r => []), "'Weekly Review'!A7:BU31": D.review, "Library!A5:AL400": D.lib, "Tape!A5:H200": D.tape, "'Weekly Review'!A3:BU6": D.rvHead || [], "Log!A4:AV4": [hd] };
    window.__loads = 0; const gr = getRanges; getRanges = async q => q.every(r => r in ans) && (q.length < 10 || ++window.__loads) ? q.map(r => JSON.parse(JSON.stringify(ans[r] || []))) : gr(q);
    return isoDay(start); })()`;
  const hide = async ms => { await h.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await h.page.clock.fastForward(ms);
    await h.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }); await h.page.waitForTimeout(800); };
  const before = await h.ev(setup);
  await hide(20000);
  check('back in front after 20 s: no reload', await h.ev('isoDay(start)') === before, before);
  await hide(5 * 60000);
  const after = await h.ev('({ start: isoDay(start), sets: D.log.filter(r => r && r[8]).length })');
  check('#364: back in front after 5 min: the new block is loaded before any write', after.start === '2027-01-04' && after.sets === 0, { before, after });
  const n1 = await h.ev('window.__loads'); await hide(5 * 60000);
  check('#364: back in front again with the sheet unchanged: one Drive check, no reload', await h.ev('window.__loads') === n1 && n1 === 1, n1);
  // typed but not saved: no reload
  const h2 = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true }); await h2.page.waitForTimeout(500);
  const b2 = await h2.ev(setup);
  await h2.page.evaluate(() => { const r = document.querySelector('.card[data-i] [data-a=reps]'); r.value = '9'; r.dispatchEvent(new Event('input', { bubbles: true })); r.blur(); });
  await h2.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await h2.page.clock.fastForward(5 * 60000);
  await h2.page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); }); await h2.page.waitForTimeout(800);
  const kept = await h2.ev(`({ start: isoDay(start), typed: document.querySelector('.card[data-i] [data-a=reps]').value })`);
  check('#364: reps typed but not saved stay on screen (no reload)', kept.typed === '9' && kept.start === b2, kept);
  check('no errors', !h.errs.length && !h2.errs.length, [...h.errs, ...h2.errs].slice(0, 3)); await h.browser.close(); await h2.browser.close();
})();
