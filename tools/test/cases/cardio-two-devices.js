// #358 (deep checks 21 Dec): the phone was left open while the PC logged a cardio session. A cardio session saved on
// the phone must go to a new row, not over the PC's row.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#plan/cardio', token: true, settings: { goals: ['muscle'], days: 4, mins: 60 } });
  await h.page.waitForTimeout(500);
  const pre = await h.ev(`(() => { D.cardio = [["2026-12-19", "Run", "30", "Easy", "", "", "07:00", "", "", ""]]; ls.set("gl.cache", D);
    const sheet = [...D.cardio, ["2026-12-21", "Bike", "40", "Moderate", "PC", "", "08:00", "", "", "", "km=12"]];   // the PC saved this one, in row 3
    const gr = getRanges; getRanges = async r => r.length === 1 && /^Cardio!/.test(r[0]) ? [sheet.map(x => x.slice())] : gr(r); render(); return D.cardio.length; })()`);
  await h.page.waitForTimeout(400);
  await h.page.evaluate(() => { const q = s => document.querySelector(s); q('#cdMin').value = '25'; q('[data-act=cdsave]').click(); }); await h.page.waitForTimeout(800);
  const rows = h.writes.join(' ').match(/Cardio![A]\d+:J\d+/g) || [];
  check('#358: the phone session is written below the PC session (row 4), not over it (row 3)', rows.includes('Cardio!A4:J4') && !rows.includes('Cardio!A3:J3'), { pre, rows });
  const got = await h.ev(`D.cardio.map(r => r[1] + " " + r[2])`);
  check('#358: the phone list has all three sessions', got.length === 3 && got[1] === 'Bike 40' && got[2].endsWith(' 25'), got);
  const k = await h.ev(`D.cardio[1][10]`);
  check('#358: column K (run distance, conditioning record) of the PC session is kept in the phone copy', k === 'km=12', k);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
