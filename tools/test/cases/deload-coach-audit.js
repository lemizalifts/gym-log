// Coach audit 22 Dec, second part. Recovery Encyclopedia 23.1 (a deload cuts sets 30-50%, keeps the loads, leaves 3+ reps in
// reserve; then back to the loads and sets from before it, no added load in the first session; the deload is left out of
// every baseline), 23.7 (10 check-in days are needed only when readiness is the second signal) and 24.3 R1/R2 (an effort
// cap means every set with 2+ reps in reserve, so no drop set or partials).
const { open, check } = require('../lib.js');
const SET = `const wide = r => { while (r.length < 70) r.push(""); return r; };
  const fill = (y, l, r, q) => { y.load = String(l); y.at = ""; y.flag = ""; y.s = y.s.map((z, j) => Object.assign({}, z, j < 2 ? { reps: String(r), rir: q, load: "" } : { reps: "", rir: "", load: "" })); };
  const mode = m => { ls.set("gl.mode", { [week + "|" + day]: m }); applyMode(); return dayRows(week, day).filter(x => x.lpd !== "skip"); };`;
(async () => {
  // Tuesday of week 5
  let h = await open({ now: '2027-01-12T09:00:00', hash: '#train', token: true }); await h.page.waitForTimeout(400);
  const a = await h.ev(`(() => { ${SET} const p = planFor(today0()); week = p.week; day = p.code; const row = wide(D.daily[dailyIndexFor(today0())]), o = {};
    row[colIdx("AC")] = "5"; o.cap = mode({ lpd: 1 }).map(x => [x.rir, x.modeNote]); row[colIdx("AC")] = "8";
    o.fresh = mode({ lpd: 1 }).map(x => [x.rir, x.modeNote]);
    settings.deloadW = [p.week]; const dl = Object.fromEntries(mode({}).map(x => [x.r, x.sets]));
    o.short = mode({ lpd: 1 }).map(x => [x.rir, x.modeNote, x.sets, dl[x.r]]);
    o.low = [80, 60].flatMap(e => mode({ energy: e }).map(x => [x.sets, dl[x.r]])); settings.deloadW = []; return o; })()`);
  check('a short session with the effort cap has 2+ in reserve and no drop set or partials', a.cap.length && a.cap.every(([r, n]) => /^[2-9]/.test(r) && !/drop set|partials/.test(n)), a.cap);
  check('a short session on a normal day still ends with the drop set or partials', a.fresh.length && a.fresh.every(([r, n]) => /^0/.test(r) && /drop set/.test(n)), a.fresh);
  check('a short session in a deload week keeps the deload sets and 3-4 in reserve', a.short.length && a.short.every(([r, n, s, d]) => /^3/.test(r) && !/drop set/.test(n) && s <= d), a.short);
  check('low energy in a deload week never gives more sets than the deload', a.low.length && a.low.every(([s, d]) => s <= d), a.low.filter(([s, d]) => s > d));

  // first session after a deload week (week 6): same load, no added load, whatever the easy deload sets look like
  const after = await h.ev(`(() => { ${SET} const out = [], bad = []; settings.deloadW = [6];
    for (const n of [...new Set(rows.filter(y => y.week === 6).map(y => y.plain))]) { const m = rows.filter(y => y.plain === n && y.week >= 1), post = m.find(y => y.week === 7), dl = m.find(y => y.week === 6); if (!post || bwLift(dl) || assistK(dl)) continue;
      for (const q of ["", "3"]) { const [lo, hi] = range(dl.reps), rp = Math.round((lo + hi) / 2); m.forEach(y => { y.load = ""; y.s = y.s.map(z => Object.assign({}, z, { reps: "", rir: "" })); }); m.filter(y => y.week < 6).slice(-3).forEach(y => fill(y, 40, rp, "1")); fill(dl, 40, Math.max(1, rp - 2), q);
        const c = coach(post); out.push(1); if (c.load !== 40 || c.reps !== rp) bad.push([n, q, c.load, c.reps, rp, c.why]); } }
    return { n: out.length, bad }; })()`);
  check('first session after a deload: the load and reps from before it, nothing added', after.n > 20 && !after.bad.length, [after.n, after.bad.slice(0, 3)]);

  // Chest set to DELOAD in the week 4 review: the Chest rows of week 5 are a deload, the other rows are not
  const g = await h.ev(`(() => { ${SET} settings.deloadW = []; ls.set("gl.mode", {}); while (D.review.length < 6) D.review.push([]); wide(D.review[4])[colIdx("BC")] = "DELOAD"; const out = [];
    for (const d of [...new Set(rows.filter(y => y.week === 5).map(y => y.day))]) { week = 5; day = d; applyMode(); for (const x of dayRows(5, d)) { const k = +((D.prog.find(v => v[0] === d && stripTags(v[3]) === x.plain) || [])[10]); fill(rows.find(y => y.plain === x.plain && y.week === 4) || x, 40, 10, "3"); const c = coach(x); out.push([exInfo(x).group === "Chest", x.rir, x.sets, x.setsBase, k, c.t, c.load]); } }
    D.review[4][colIdx("BC")] = ""; return out; })()`);
  const ch = g.filter(v => v[0]), ot = g.filter(v => !v[0]);
  check('a muscle group set to DELOAD: 3-4 in reserve, the deload sets and no added load on its rows', ch.length && ch.every(v => /^3/.test(v[1]) && v[2] === Math.min(v[3], v[4]) && v[5] === 3.5 && v[6] === 40), ch);
  check('the other groups keep their plan that week', ot.length && ot.every(v => !/^3–4/.test(v[1]) && v[2] === v[3]), ot.filter(v => /^3–4/.test(v[1])));

  // found in review: a swapped lift in a group deload, high-rep bodyweight sets, a lift whose only session is the deload
  const v = await h.ev(`(() => { ${SET} const o = {}, clear = n => rows.filter(y => y.plain === n).forEach(y => { y.load = ""; y.s = y.s.map(z => Object.assign({}, z, { reps: "", rir: "" })); });
    D.review[4][colIdx("BH")] = "DELOAD"; week = 5; day = "D1"; const sq = dayRows(5, "D1")[0], n0 = sq.plain; sq.orig = sq.orig || n0; sq.plain = "Leg press (feet low)"; applyMode(); o.swap = [sq.sets, sq.setsBase, exInfo(sq).group]; sq.plain = n0; D.review[4][colIdx("BH")] = "";
    settings.deloadW = [6]; const n = "Seated cable fly", m = rows.filter(y => y.plain === n && y.week >= 1), at = w => m.find(y => y.week === w); clear(n); [3, 4, 5].forEach(w => fill(at(w), 7.5, 20, "1")); fill(at(6), 7.5, 10, "4"); const c = coach(at(7)); o.high = [c.load, c.reps, evKey(c, at(7)), failDue(at(7))];
    clear(n); fill(at(6), 40, range(at(6).reps)[1], "4"); o.only = coach(at(7)).load; settings.deloadW = []; return o; })()`);
  check('group deload: a swapped lift gets fewer sets too', v.swap[2] === 'Quads' && v.swap[0] < v.swap[1], v.swap);
  check('after a deload: 20 reps before it stay 20 reps, the card links the deload evidence and asks for no failure set', v.high[0] === 7.5 && v.high[1] === 20 && v.high[2] === '7.2' && v.high[3] === false, v.high);
  check('a lift first done in the deload week: no added load the week after', v.only === 40, v.only);

  // ADD right before a deload week would raise the sets after it
  const s = await h.ev(`rsLoad().then(() => { ${SET} rsApi.sug = () => "ADD"; const r = wide(D.review[5] = D.review[5] || []); r[colIdx("BB")] = "ADD"; settings.goals = ["muscle"]; settings.deloadW = [6]; const a = sugOf(5, 0); settings.deloadW = []; const b = sugOf(5, 0); r[colIdx("BB")] = ""; const e = wide(D.review[5]); e[colIdx("BN")] = "ADD"; settings.deloadW = [6]; const c = sugOf(5, 3); settings.deloadW = []; e[colIdx("BN")] = ""; return [a, b, c]; })`);
  check('ADD becomes HOLD when the next week is a deload week, and stays ADD when it is not', /^HOLD/.test(s[0]) && s[1] === 'ADD' && /^HOLD/.test(s[2]), s);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // Sunday of week 7: two lifts down 6% for 3 weeks and short sleep, with no readiness check-ins = the deload offer
  h = await open({ now: '2027-01-31T20:00:00', hash: '#today', token: true }); await h.page.waitForTimeout(400);
  const o = await h.ev(`(() => { ${SET} settings.goals = ["muscle"]; settings.deloadW = []; const i = dailyIndexFor(today0()), W = 7, two = [...new Set(rows.filter(y => y.week === W).map(y => y.plain))].filter(n => { const y = rows.find(z => z.plain === n && z.week === W); return dnum(y) >= 6 * 7 && dnum(y) % 7 >= 0 && !bwLift(y) && !assistK(y) && range(y.reps)[0] <= 10; }).slice(0, 4);
    rows.forEach(y => { if (y.week < 1) return; const on = y.week <= W && y.week >= 4 && two.includes(y.plain); if (on) fill(y, 200 * (1 - 0.06 * (y.week - 4) / 3), 8, "1"); else { y.load = ""; y.s = y.s.map(z => Object.assign({}, z, { reps: "", rir: "" })); } });
    const run = (sleep, ready) => { for (let k = 0; k <= i; k++) { const r = wide(D.daily[k]); r[colIdx("AC")] = k > i - 14 ? sleep : "7.5"; r[colIdx("AZ")] = k > i - 14 ? ready : "4"; } return !!(deloadSug(W) || {}).lvl; };
    return { two, sleepOnly: run("5", ""), neither: run("7.5", ""), readyOnly: run("7.5", "2") }; })()`);
  check('short sleep alone supports the deload offer without readiness check-ins', o.sleepOnly === true && o.neither === false && o.readyOnly === true, o);
  check('no errors (offer)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
