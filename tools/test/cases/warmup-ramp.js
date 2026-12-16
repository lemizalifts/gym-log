const { open, check } = require('../lib.js');
// Warm-up sets by rep range on the first exercise of the session (Conditioning Encyclopedia 17.3, Kyle's pick C5):
// 10+ reps = 1 set at about 75%; 6-9 reps = 2 sets (50%, 80%); 5 or fewer = 3 sets (50%, 70%, 85%). Low end of the range decides.
(async () => {
  const h = await open({ now: '2026-12-21T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  const wu = (reps, W, k = 0) => h.ev(`(() => { const x = dayRows(week, day)[${k}], keep = x.reps; x.reps = ${JSON.stringify(reps)}; const r = warmup(x, ${W}); x.reps = keep; return r; })()`);
  const sets = t => [...String(t).matchAll(/([\d.]+) × (\d+)/g)].map(m => [+m[1], +m[2]]);
  const near = (v, f, W = 100) => Math.abs(v / W - f) <= 0.06;
  let t = await wu('10-15', 100), s = sets(t); check('10-15 reps: 1 set of 3-5 at about 75%', s.length === 1 && near(s[0][0], 0.75) && s[0][1] >= 3 && s[0][1] <= 5, t);
  t = await wu('12', 100); check('12 reps: 1 set', sets(t).length === 1, t);
  t = await wu('6-10', 100); s = sets(t); check('6-10 reps: 2 sets, about 50% x 5 then 75-80% x 3-4', s.length === 2 && near(s[0][0], 0.5) && s[0][1] === 5 && s[1][0] >= 75 && s[1][0] <= 80 && s[1][1] >= 3 && s[1][1] <= 4, t);
  t = await wu('8-12', 100); check('8-12 reps: the low end decides, 2 sets', sets(t).length === 2, t);
  t = await wu('3-5', 100); s = sets(t); check('3-5 reps: 3 sets, about 50%, 70%, 85-90% x 1-2', s.length === 3 && near(s[0][0], 0.5) && near(s[1][0], 0.7) && s[2][0] >= 85 && s[2][0] <= 90 && s[2][1] <= 2, t);
  t = await wu('5', 100); check('5 reps: 3 sets', sets(t).length === 3, t);
  for (const r of ['3-5', '6-10', '10-15']) { t = await wu(r, 100); check(r + ': no warm-up set over 5 reps, loads rise, all under the working load', sets(t).every(v => v[1] <= 5 && v[0] < 100) && sets(t).every((v, i, a) => !i || v[0] > a[i - 1][0]), t); }
  t = await wu('10-15', 10); check('light load, 10+ reps: one easy set in words', /^1 easy set/.test(t), t);
  t = await wu('6-10', 10); check('light load, 6-9 reps: 2 easy sets', /^2 easy/.test(t), t);
  t = await wu('3-5', 10); check('light load, 5 or fewer: 3 easy sets', /^3 easy/.test(t), t);
  // Kyle 16 Dec 17:47: the first exercise of a muscle group gets the full ramp, also later in the session; a muscle already worked gets none
  const pick = await h.ev(`(() => { const rs = dayRows(week, day).filter(y => y.lpd !== 'skip'), g = y => exInfo(y).group; let same = -1, fresh = -1;
    rs.forEach((y, i) => { if (!i || !g(y)) return; const seen = rs.slice(0, i).some(z => g(z) === g(y)); if (seen && same < 0) same = dayRows(week, day).indexOf(y); if (!seen && fresh < 0) fresh = dayRows(week, day).indexOf(y); }); return [same, fresh]; })()`);
  if (pick[1] >= 0) { t = await wu('3-5', 100, pick[1]); check('later exercise, new muscle: full ramp by rep range, no "Already warm"', sets(t).length === 3 && !/Already warm/.test(t), t); }
  if (pick[0] >= 0) { t = await h.ev(`(() => { const x = dayRows(week, day)[${pick[0]}], keep = x.reps; x.reps = '3-5'; const r = warmup(x, 100); x.reps = keep; return r; })()`); check('later exercise, muscle already worked: no ramp', t === null || /^1 feeder/.test(t), t); }
  check('the seed day has a later exercise for a new muscle', pick[1] >= 0, pick);
  const line = await h.page.evaluate(() => { const el = document.querySelector('[data-wu]'); return el ? { tag: el.tagName, txt: (el.querySelector('summary') || el).innerText.replace(/\s+/g, ' ') } : null; });
  check('Train card: the warm-up is still one compact line', !!line && /^Warm-up/i.test(line.txt) && line.txt.length < 80, line);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
