// Kyle 26 Dec 2026: "Performance vs last week" compared a 160 kg press at one gym with a 60 kg press on another machine at a holiday gym
// (-47.3%), and the Sunday review used the same numbers. A lift is now compared only with itself on the same machine.
const { open, check } = require('../lib.js');
const put = (v, load, reps, rir, mach = '') => { while (v.length < 48) v.push(''); v[7] = String(load); [0, 1, 2].forEach(k => { v[8 + 2 * k] = String(reps); v[9 + 2 * k] = String(rir); v[29 + k] = String(load); }); v[45] = mach; v[22] = '3'; };
// gain[w] = load factor in week w; away(w, r) = the machine name of a row
const build = (gain, away = () => '', sugs = {}) => D => {
  D.log.forEach(r => { const w = +r[0]; if (gain[w] && r[1][0] === 'D') { const m = away(w, r); put(r, Math.round(100 * gain[w] * (m ? 0.4 : 1) * 10) / 10, 10, 1, m); } });
  while (D.review.length < 12) D.review.push([]);
  for (const w of [1, 2, 3, 4, 5]) { const r = D.review[w]; while (r.length < 70) r.push(''); r[0] = String(w); [53, 58, 63, 65].forEach(c => { r[c] = sugs[w] || 'ADD'; }); }
  D.daily.forEach(r => { while (r.length < 65) r.push(''); });
};
const at = (gain, away, sugs, extra) => open({ now: '2027-01-11T05:00:00', hash: '#progress/review', token: true, mut: D => { build(gain, away, sugs)(D); if (extra) extra(D); } });
const ready = async h => { await h.ev('setTab = true; render(); rsLoad().then(() => 1)'); await h.page.waitForTimeout(700); return h; };
const sugAll = (h, w) => h.ev(`reviewGroups().map((_, k) => sugOf(${w}, k))`);
(async () => {
  // every lift moves to another machine with a much smaller number in week 4
  let h = await ready(await at({ 1: 1, 2: 1.02, 3: 1.04, 4: 1.06 }, w => w === 4 ? 'Holiday gym' : ''));
  let s = await sugAll(h, 4);
  check('all lifts on new machines: every group keeps its sets, no ADD and no CUT', s.every(x => x === 'HOLD (not enough evidence)'), s);
  const day1 = w => h.ev(`(() => { const r = D.daily[4]; while (r.length < 65) r.push(""); r[2] = "${w}"; r[6] = "D1"; return field(4, F.training.find(f => f[0] === "BH")).replace(/<[^>]+>/g, "|"); })()`);
  let t = await day1(4);
  check('Today box: new machines give no percentage and say why', /0 of \d+ lifts compared, not enough/.test(t) && /\|–\|/.test(t) && !/%/.test(t), t);
  s = await sugAll(h, 3);
  check('same machines, 2% up a week: ADD', s.every(x => x === 'ADD'), s);
  t = await day1(3); check('Today box: the same machines give a percentage', /\|\+\d+(\.\d)?%\|/.test(t), t);
  const auto = h.writes.join(' '); check('the 04:00 apply after the holiday week writes HOLD, never ADD', /HOLD/.test(auto) && !/"ADD"/.test(auto), auto.slice(0, 300));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // half the days at another gym each week: from its third use a lift counts again
  h = await ready(await at({ 1: 1, 2: 1.02, 3: 1.04, 4: 1.06 }, (w, r) => +r[1][1] > 3 ? 'Gym B' : ''));
  s = await sugAll(h, 3); check('a fixed half-week split has evidence in week 3', s.every(x => x === 'ADD'), s); await h.browser.close();

  // falling two weeks running on the same machines, although the sheet says ADD
  h = await ready(await at({ 1: 1, 2: 1, 3: 0.95, 4: 0.9 }));
  s = await sugAll(h, 4); check('down two weeks running: CUT for the 3 muscles, HOLD for the rest', s.slice(0, 3).every(x => x === 'CUT') && s[3] === 'HOLD', s);
  s = await sugAll(h, 3); check('down one week only: HOLD', s.every(x => x === 'HOLD'), s);
  await h.browser.close();

  // no change: HOLD. A sheet that says CUT because of a machine change is not followed
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, undefined, { 4: 'CUT' }));
  s = await sugAll(h, 4); check('no change: HOLD, also when the sheet says CUT', s.every(x => x === 'HOLD'), s); await h.browser.close();

  // one wild lift: its real change shows, the total holds it to 10%
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, undefined, {}, D => { const r = D.log.find(r => r[0] === '4' && r[1] === 'D2'); put(r, 200, 10, 1); }));
  const p = await h.ev(`(() => { const x = rows.find(r => r.week === 4 && r.day === "D2"), k = rvSlot(x), p = rsApi.perf(4, k); return { top: Math.max(...p.lifts.map(l => l.d)), pct: p.pct, n: p.lifts.length }; })()`);
  check('one lift up 100%: shown as it is, held to 10% in the total', p.top > 0.4 && p.pct <= 0.1 / p.n + 1e-9 && p.pct > 0, p);
  await h.ev(`pWeek = 4; render(); 1`); await h.page.waitForTimeout(300);
  t = await h.page.evaluate(() => document.querySelector('.sunrv').textContent);
  check('the review shows coverage, hard sets, and no old index', /lifts compared/.test(t) && /Hard sets this week/.test(t) && !/Index/.test(t), t.slice(0, 500));
  check('no errors at the end', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // joint pain 6+ still cuts without evidence
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, w => w === 4 ? 'Holiday gym' : '', {}, D => { D.review[4][22] = '7'; }));
  s = await sugAll(h, 4); check('joint pain 6+ still gives CUT', s.every(x => x === 'CUT'), s); await h.browser.close();
})();
