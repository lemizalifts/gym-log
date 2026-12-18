/* BS11 coach replay. Runs the coach on made-up weeks (no one's real data: the public repo must not hold it) and prints
   one line per lift: the advice for week 2 after three kinds of week 1 (easy, on target, missed). The CI job runs this on
   the pull request's base and head and shows the lines that differ, so a coach change shows its effect set by set.
   Run: node tools/coach-replay.js > replay.txt */
const { open } = require('./test/lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const CASES = { easy: [['14', '4'], ['13', '4'], ['13', '4']], target: [['10', '2'], ['9', '2'], ['9', '1']], missed: [['6', '0'], ['5', '0'], ['5', '0']] };
(async () => {
  const lines = [];
  for (const [cname, sets] of Object.entries(CASES)) {
    const h = await open({ now: '2026-12-21T09:00:00', hash: '#today', mut: D => D.log.filter(r => r[0] === '1').forEach((r, i) => fill(r, String(20 + (i % 9) * 10), sets)) });
    const out = JSON.parse(await h.ev(`JSON.stringify(rows.filter(x => x.week === 2).map(x => { let c; try { c = coach(x); } catch (e) { c = { err: String(e) }; } return [x.day, stripTags(x.name), c.none ? "none" : [c.load, c.reps, c.t, c.why || ""].join(" | ")]; }))`));
    for (const [d, n, a] of out) lines.push(`${cname} | ${d} | ${n} | ${a}`);
    await h.browser.close();
  }
  console.log(lines.join('\n'));
})();
