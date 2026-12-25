// #368 (deep checks 21 Dec): rows that #366 damaged (reading 1 in the Site column, readings one column left, F empty)
// are repaired once on load. Rows that do not match that exact pattern are never touched.
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#progress', token: true, mode: 'hang' }); await h.page.waitForTimeout(600);
  const r = await h.ev(`(() => { const i0 = D.tape.findIndex(v => v && v[0] === "2" && v[2] === "Waist at navel");
    const put = (j, b, c, d, e, f) => { const v = D.tape[i0 + j]; v[1] = b; v[2] = c; v[3] = d; v[4] = e; v[5] = f; };
    put(0, "2026-12-21", "40,5", "41", "42", "");      // the bug's exact pattern
    put(1, "2026-12-21", "101", "", "", "");            // the bug with only reading 1 typed
    put(2, "2026-12-21", "55", "56", "57", "58");       // F filled: hand edit, leave
    put(3, "", "38", "", "", "");                       // no date: not the bug, leave
    put(4, "2026-12-21", "Arm R relaxed", "35", "", ""); // a text site: leave
    queue.length = 0; const n = tapeRepair(); const ranges = queue.flatMap(q => q.data.map(d => d.range + "=" + JSON.stringify(d.values[0])));
    return { n, i0, rows: [0, 1, 2, 3, 4].map(j => D.tape[i0 + j].slice(1, 6)), ranges, again: (queue.length = 0, tapeRepair()) }; })()`);
  check('#368: the damaged row gets its site back and the readings move to D:F', JSON.stringify(r.rows[0]) === JSON.stringify(['2026-12-21', 'Waist at navel', '40.5', '41', '42']), r.rows[0]);
  check('#368: a damaged row with one reading is repaired too', JSON.stringify(r.rows[1]) === JSON.stringify(['2026-12-21', 'Arm R relaxed', '101', '', '']), r.rows[1]);
  check('#368: a row with F filled (hand edit) is not touched', JSON.stringify(r.rows[2]) === JSON.stringify(['2026-12-21', '55', '56', '57', '58']), r.rows[2]);
  check('#368: a row with no date is not touched', r.rows[3][1] === '38', r.rows[3]);
  check('#368: a row whose site is text is not touched', r.rows[4][1] === 'Arm R relaxed' && r.rows[4][2] === '35', r.rows[4]);
  check('#368: exactly 2 writes, to C:F of those rows', r.n === 2 && r.ranges.length === 2 && r.ranges.every(x => /^Tape!C\d+:F\d+=/.test(x)), r.ranges);
  check('#368: a second run changes nothing', r.again === 0, r.again);
  check('#368: every full load runs the repair', /tapeRepair\(\)/.test(await h.ev('loadAll.toString()')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
