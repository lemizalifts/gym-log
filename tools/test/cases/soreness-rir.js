// Coach audit 22 Dec: soreness 4 or more today = 3 reps in reserve for that muscle (Recovery Encyclopedia Part 24,
// Soreness row and R5). Today already said "Stop those sets with 3 reps in reserve", but Train still showed the plan's
// 0-1 reps in reserve and a failure last set for that muscle.
const { open, check } = require('../lib.js');
const run = v => `(() => { const i = dailyIndexFor(today0()), p = planFor(today0()), row = D.daily[i], c = colIdx(soreCol().Chest); while (row.length <= c) row.push(""); row[c] = "${v}"; week = p.week; day = p.code; applyMode();
  return { rd: (readiness(i, p.code, p.week) || {}).text || "", rows: dayRows(week, day).map(x => ({ g: exInfo(x).group, rir: String(x.rir) })) }; })()`;
(async () => {
  const h = await open({ now: '2026-12-22T09:00:00', hash: '#train', token: true }); await h.page.waitForTimeout(600);
  let r = await h.ev(run(4));
  const chest = r.rows.filter(x => x.g === 'Chest'), other = r.rows.filter(x => x.g !== 'Chest');
  check('Today tells the person to stop chest sets with 3 reps in reserve', /Chest still sore.*3 reps in reserve/.test(r.rd), r.rd);
  check('chest soreness 4: every chest exercise on Train is at 3 reps in reserve, no failure set', chest.length >= 2 && chest.every(x => x.rir === '3'), chest);
  check('the other muscles keep the plan', other.some(x => /F|0-1|^1$/.test(x.rir)), other);
  r = await h.ev(run(3));
  check('chest soreness 3: chest keeps the plan', r.rows.filter(x => x.g === 'Chest').every(x => x.rir !== '3'), r.rows);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
