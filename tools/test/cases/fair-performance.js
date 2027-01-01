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
  await h.ev(`[18, 19, 20].forEach(c => { D.review[3][c] = "2147483648"; }); 1`);
  s = await sugAll(h, 3);
  check('same machines, 2% up a week: ADD, whatever the soreness average cells hold', s.every(x => x === 'ADD'), s);
  await h.ev(`D.review[3][17] = "4"; 1`); s = await sugAll(h, 3); check('stress 4 of 5: HOLD', s.every(x => x === 'HOLD'), s); await h.ev(`D.review[3][17] = ""; 1`);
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

  // half of the lifts: 3 of 7 on known machines is not enough, 4 of 7 is
  const BACK = `[...new Set(rows.filter(x => x.week === 4 && rvSlot(x) === 2).map(x => x.plain))]`;
  h = await ready(await at({ 1: 1, 2: 1.02, 3: 1.04, 4: 1.06 }));
  s = await h.ev(`(async () => { const all = ${BACK}, out = [all.length]; for (const n of [3, Math.ceil(all.length / 2)]) { rows.forEach(x => { if (x.week === 4 && rvSlot(x) === 2) x.vr = all.indexOf(x.plain) >= n ? "Other gym" : ""; }); await new Promise(r => setTimeout(r)); out.push([rsApi.perf(4, 2).lifts.length, sugOf(4, 2)]); } return out; })()`);
  check('under half of the lifts compared: HOLD; half: ADD', s[0] > 6 && s[1][0] === 3 && /not enough/.test(s[1][1]) && s[2][1] === 'ADD', s);
  // a plan with only 2 lifts for a muscle needs both; one lift on two machines is one lift
  s = await h.ev(`(async () => { const all = ${BACK}, keep = rows; const go = async f => { rows = keep.filter(x => rvSlot(x) !== 2 || f(x)); rows.forEach(x => { x.vr = ""; }); await new Promise(r => setTimeout(r)); return sugOf(4, 2); }; const a = await go(x => all.indexOf(x.plain) < 2), b = await go(x => all.indexOf(x.plain) < 1); const d = await go(x => { const i = all.indexOf(x.plain); if (i === 2) { x.added = true; x.vr = "New"; } return i < 2 || (i === 2 && x.week === 4); }); const c = await go(x => all.indexOf(x.plain) < 2 && !(x.week === 4 && x.plain === all[1] && (x.s.forEach(z => { z.reps = ""; }), 0))); rows = keep; return [a, b, c, d]; })()`);
  check('a plan with 2 lifts for a muscle: both = ADD, also with a lift added by hand; 1 lift, or 1 of the 2 = not enough', s[0] === 'ADD' && s[3] === 'ADD' && /not enough/.test(s[1]) && /not enough/.test(s[2]), s);
  await h.browser.close();

  // assisted machine: less help is progress; bodyweight lift: the body counts; RIR 99 is held to 5; an earlier block counts
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, undefined, {}, D => { D.lib.forEach(v => { if (v[0] === 'Weighted pull-up') v[0] = 'Assisted pull-up machine'; }); D.log.forEach(r => { if (r[26] === 'Weighted pull-up') { r[2] = r[26] = 'Assisted pull-up machine'; if (+r[0] > 0 && +r[0] < 5) put(r, [60, 54, 46, 38][r[0] - 1], 10, 1); } }); }));
  const one = n => `(() => { const x = rows.filter(r => r.week === 4 && r.plain === ${JSON.stringify(n)}).pop(); return rsApi.perf(4, rvSlot(x)).lifts.find(l => l.n === x.plain).d; })()`;
  s = await h.ev(one('Assisted pull-up machine')); check('assisted pull-up with less help each week goes up', s > 0.02, s);
  s = await h.ev(`(async () => { rows.filter(r => r.week === 4 && r.plain === "Pec deck").forEach(x => { x.s[0].rir = "99"; }); await new Promise(r => setTimeout(r)); return ${one('Pec deck')}; })()`); check('RIR 99 counts as 5', s > 0 && s < 0.12, s);
  s = await h.ev(`(async () => { const w4 = rows.filter(r => r.week === 4); hrows = rows.filter(r => r.week > 0 && r.week < 4).map(r => ({ ...r, arch: 1, bw: r.week, week: r.week - 3 })); rows = w4; await new Promise(r => setTimeout(r)); const a = rsApi.perf(4, 0).lifts.length; hrows.forEach(y => { y.s = y.s.map(z => ({ ...z, rir: "4" })); }); await new Promise(r => setTimeout(r)); const y = hrows.find(r => r.week === 0 && r.day === "D1"), z = hrows.find(r => r.week === -1 && r.day === "D1"); return [a, rsApi.perf(4, 0).lifts.length, dnum(y) - dnum(z)]; })()`);
  check('uses in the block before count, 7 days a week; its easy weeks do not', s[0] >= 3 && s[1] === 0 && s[2] === 7, s); await h.browser.close();
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, undefined, {}, D => D.log.forEach(r => { if (r[26] === 'Weighted pull-up' && +r[0] > 0 && +r[0] < 5) put(r, r[0] === '4' ? 5 : 2.5, 10, 1); })));
  s = await h.ev(one('Weighted pull-up')); check('weighted pull-up +2.5 to +5 kg: a few percent, not 100%', s > 0.01 && s < 0.06, s); await h.browser.close();

  // the file that works out the suggestions cannot load: nothing is saved, by hand or at 04:00
  let off = true;
  h = await open({ now: '2027-01-11T05:00:00', hash: '#progress/review', token: true, mut: build({ 1: 1, 2: 1.02, 3: 1.04, 4: 1.06 }), route: page => page.route('**/review-sets.js*', r => off ? r.abort() : r.fallback()) });
  await h.ev('setTab = true; pWeek = 4; render(); 1'); await h.page.waitForTimeout(900);
  await h.page.evaluate(() => document.querySelector('[data-act=acceptall]').click()); await h.page.waitForTimeout(500);
  const wr = () => h.writes.join(' ').match(/Weekly Review'!(BC|BH|BM|BO)\d+/g) || [];
  check('no file: no suggestion shown and no decision saved', !wr().length && await h.page.evaluate(() => /Suggested: –/.test(document.querySelector('.sunrv').textContent) && /did not load/.test(document.querySelector('.sunrv').textContent)), wr());
  off = false; await h.ev('render(); 1'); for (let k = 0; k < 60 && wr().length < 4; k++) await h.page.waitForTimeout(250); await h.page.waitForTimeout(900);
  check('the file is there again: the 04:00 decisions are saved once', wr().length === 4, wr()); await h.browser.close();

  // Accept all while the file still loads: two taps save once; another week on the screen = nothing is saved there
  for (const move of [false, true]) {
    let go, wait = false; const gate = new Promise(r => { go = r; });
    h = await open({ now: '2027-01-08T12:00:00', hash: '#progress/review', token: true, mut: build({ 1: 1, 2: 1.02, 3: 1.04, 4: 1.06 }), route: page => page.route('**/review-sets.js*', async r => { if (wait) await gate; await r.fallback(); }) });
    await h.ev('setTab = true; render(); 1'); for (let k = 0; k < 40 && wr().length < 4; k++) await h.page.waitForTimeout(250);   // first the 04:00 decisions of week 3
    wait = true; const n0 = wr().length; await h.ev('rsApi = null; rsLoad.p = null; pWeek = 3; render(); 1');
    await h.page.evaluate(() => { const b = document.querySelector('[data-act=acceptall]'); b.click(); b.click(); });
    if (move) await h.ev('pWeek = 2; render(); 1');
    go(); await h.page.waitForTimeout(1200);
    check(move ? 'Accept all, then another week before the file loads: nothing saved' : 'Accept all twice while the file loads: saved once', wr().length - n0 === (move ? 0 : 4), wr()); await h.browser.close();
  }

  // joint pain 6+ still cuts without evidence
  h = await ready(await at({ 1: 1, 2: 1, 3: 1, 4: 1 }, w => w === 4 ? 'Holiday gym' : '', {}, D => { D.review[4][22] = '7'; }));
  s = await sugAll(h, 4); check('joint pain 6+ still gives CUT', s.every(x => x === 'CUT'), s); await h.browser.close();
})();
