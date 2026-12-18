/* Session end (Kyle 18 Dec 19:33: "the moment your recap screen pops"): the first time the done screen shows right after
   a session, its clock time goes to Daily BO and the screen says "Finished at". Later views keep that time. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-18T18:47:00', token: true });
  await h.ev('const g = {}; g[settings.sheetId] = 1; ls.set("gl.grid68", g)');   // the column exists
  const i = await h.ev('week = 1; day = "D5"; sessIdx(1, "D5")');
  const end = new Date(2026, 11, 18, 18, 45).getTime(), st = new Date(2026, 11, 18, 16, 2).getTime();
  const a = await h.ev(`sdTime({ start: ${st}, end: ${end} })`);
  check('the done screen says when it finished', /Started at 16:02\. Finished at 18:47\. Session time 2 h 45 min\./.test(a), a);
  check('the time is in the Daily row of that session (column BO)', await h.ev(`String(D.daily[${i}][colIdx("BO")])`) === '18:47');
  await h.page.waitForTimeout(600);
  check('it is written to the sheet with the minutes (BO end, BP minutes)', h.writes.some(w => /Daily!BO\d+:BP\d+/.test(w) && /"18:47",165/.test(w)), h.writes.slice(-2));
  // later: the time does not move
  await h.ev('Date.now = () => new Date(2026, 11, 18, 20, 10).getTime()');
  const b = await h.ev(`sdTime({ start: ${st}, end: ${end} })`);
  check('opening the recap later keeps 18:47', /Finished at 18:47\. Session time 2 h 45 min\./.test(b), b);
  // an old session seen days later, with no time saved: no stamp
  const c = await h.ev(`(week = 1, day = "D1", sdTime({ start: ${st - 4 * 864e5}, end: ${end - 4 * 864e5} }))`);
  check('an old session gets no made-up end time', !/Finished/.test(c) && !(await h.ev('String((D.daily[sessIdx(1, "D1")] || [])[colIdx("BO")] || "")')), c);
  check('the sheet range read includes BO', await h.ev('/Daily!A6:BP177/.test(String(loadAll))'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
