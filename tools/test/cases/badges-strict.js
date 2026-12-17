// Kyle 16 Dec 23:56-23:58: badges must come from lifts actually done, on the real lift. No estimated maxes, no pendulum or hack
// squat for Squat, no dip machine for dips, and the SBD page counts only paused (competition) bench. Old wrong badges are reset once.
const { open, check } = require('../lib.js');
const fill = (v, plain, load, reps) => { while (v.length < 47) v.push(''); v[2] = plain; v[26] = plain; v[7] = String(load); reps.forEach((r, k) => { v[8 + 2 * k] = String(r); v[9 + 2 * k] = '1'; v[29 + k] = String(load); }); };
const mut = D => {
  const put = (w, d, plain, load, reps) => { const r = D.log.find(r => r && r[0] === String(w) && r[1] === d && !r.done); r.done = 1; fill(r, plain, load, reps); };
  put(1, 'D1', 'Pendulum squat', 160, [8, 7, 7]);       // e1RM about 2.9x bodyweight, but not a back squat
  put(1, 'D1', 'Hack squat', 120, [8]);
  put(1, 'D2', 'Seated dip machine', 120, [16, 10]);   // 16 reps on a machine are not dips
  put(1, 'D2', 'Bench press', 100, [5]);               // touch-and-go: not the competition lift
  put(1, 'D3', 'Competition bench press', 80, [3]);    // paused: counts
  put(1, 'D3', 'Deadlift', 150, [1]);                  // a real single
  for (const r of D.log) delete r.done;
  for (let k = 0; k < 20; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 10) row.push(''); row[8] = '76'; }
};
(async () => {
  const h = await open({ hash: '#progress', now: '2026-12-21T19:00:00', mut, ls: { 'gl.badgesSeen': ['Squat 1.5×', 'Squat 2×', '5 dips', '10 dips', 'Bench 1.25×', 'First session'], 'gl.badgeVer': 5, 'gl.badgesNew': ['10 dips'] } });
  await h.page.waitForTimeout(800);
  const B = JSON.parse(await h.ev('badgeCheck(); JSON.stringify(badges())')), got = n => (B.find(b => b[1] === n) || [])[2], how = n => (B.find(b => b[1] === n) || [])[5];
  const seen = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesSeen", []))'));
  check('pendulum and hack squat earn no Squat badge', !got('Squat 1.5×') && /back squat lifted: 0.00×/.test(how('Squat 1.5×')), how('Squat 1.5×'));
  check('dip machine earns no dips badge', !got('5 dips'), how('5 dips'));
  check('bench ratio = heaviest paused bench lifted (80 / 76), not the touch-and-go set or an estimate', got('Bench 1×') && !got('Bench 1.25×') && /paused bench lifted: 1\.05×/.test(how('Bench 1×')), how('Bench 1×'));
  check('deadlift ratio from the real single (150 / 76 = 1.97×)', !got('Deadlift 2×') && /1\.97×/.test(how('Deadlift 2×')), how('Deadlift 2×'));
  check('one-time reset: wrong old badges are gone from the kept list', !seen.some(n => /^Squat|dips|Bench 1\.25/.test(n)) && seen.includes('First session') && seen.includes('Bench 1×'), seen);
  check('the NEW tag of a removed badge goes too', !JSON.parse(await h.ev('JSON.stringify(ls.get("gl.badgesNew", []))')).includes('10 dips'));
  const pl = JSON.parse(await h.ev('JSON.stringify((() => { const d = plData(); return { bench: d.bench && d.bench.rep[1], squat: !!d.squat, dl: d.deadlift && d.deadlift.single }; })())'));
  check('SBD: bench only from the paused set, no squat (pendulum and hack do not count), deadlift single', pl.bench === 80 && !pl.squat && pl.dl === 150, pl);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
