/* Gym Nut: year recap (AF46 Year in Iron, AF47 training type, AF170 next-year goals, AF171 best five of the month,
   AF173 year recap quiz). Built 22 Dec 2026 for Kyle's yeses on the 200-features page.
   app.js loads this file the first time Progress opens (recLoad) and passes its own names in G: functions as they are and
   app.js `let` values as getters (G.D, G.reduceMotion), so a value app.js changes later is read fresh.
   Everything is worked out on the phone from the Log (vrows(): every block, this one and earlier ones). Nothing is sent.
   Rules (Attendance and Nudges 2026, Part 4.1 to 4.3): weeks, not days in a row; a run shows only at 2 weeks or more and never
   for under-18s (ADOL: lifetime totals only); nothing counts or names sessions that did not happen; no loss words
   (lose, slip, fall behind, fail, should, must, missed). Under 18 (u18()): no body weight and no comparison with others.
   A page that depends on a setting says so: needs: "wearable" (gates.js); yearPages leaves it out. Motion follows the app's reduced-motion setting. */
window.GN_RECAP_V = "1.394.18";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_RECAP = G => {
"use strict";
const { can, CV, dateSay, $, esc, num, settings, saveSettings, vrows, loggedSets, sLoad, trueLoad, unitOf, dIndexOf, dateForIndex, atMs, atHour, tagsOf, mk, keyOf, nice,
  records, rowGym, gyms, u18, badges, ls, fmtKg, fmtL, today0, isoDay, exInfo, sessMins, dval, rarityCol, RARITY_N, render, tapWord } = G;
const DAY = 864e5, MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const n0 = v => Math.round(v).toLocaleString("en-GB");
const dd = dateSay({ day: "numeric", month: "short" });
const ddw = dateSay({ weekday: "short", day: "numeric", month: "short" });
const hm = h => String(Math.floor(h)).padStart(2, "0") + ":" + String(Math.round((h % 1) * 60) % 60).padStart(2, "0");
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const plural = (n, w, p) => n0(n) + " " + (n === 1 ? w : p || w + "s");
// the recap year: the year that is ending, until 15 Jan; the entry stands out from 1 Dec to 15 Jan
const yrOf = () => { const t = today0(); return t.getMonth() === 0 && t.getDate() <= 15 ? t.getFullYear() - 1 : t.getFullYear(); };
const inSeason = () => { const t = today0(); return t.getMonth() === 11 || (t.getMonth() === 0 && t.getDate() <= 15); };
const goalYr = () => { const t = today0(); return t.getMonth() === 11 ? t.getFullYear() + 1 : t.getFullYear(); };
const reduce = () => !!G.reduceMotion;
// a row's day: the "Done at" stamp (Log AV) when there is one, else its planned day
const dOf = y => { const t = atMs(y); return t != null ? new Date(t) : dateForIndex(dIndexOf(y)); };
const monday = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const inKg = (y, w) => { const u = unitOf(mk(y)); return u === "lb" ? w * 0.4536 : u === "kg" ? w : trueLoad(y, w) || 0; };   // the number on the machine, in kg; a stack number that was never measured is 0
const rankKg = p => p.kg || p.w / 1e6;   // never measured: below each measured set, the higher number first
const heavier = (p, q) => !q || (rankKg(p) - rankKg(q) || p.r - q.r) > 0;
const e1 = (w, r) => w * (1 + Math.min(r, 12) / 30);   // ranking only (Epley); the app's full estimate lives in app.js
const FREE = ["bar", "free", "bw"], MACH = ["pin", "cable", "plate", "smith"];
const LEGS = ["Quads", "Hamstrings", "Legs", "Glutes", "Calves"];
const illSet = () => { const s = new Set(), il = settings.ill, add = (a, b) => { if (!a) return; for (let d = new Date(a + "T12:00:00"), e = new Date((b || isoDay(today0())) + "T12:00:00"), k = 0; d <= e && k < 400; d = new Date(d.getTime() + DAY), k++) s.add(isoDay(monday(d))); };
  if (il) add(il.from, il.better); [...(settings.illLog || []), ...(settings.holdLog || [])].forEach(e => add(e[0], e[1])); add(settings.hold); return s; };   // weeks on Hold progress leave the run too, as on Today (app.js heldDay)

/* ===== numbers for one date range [a, b) ===== */
function stats(a, b, lite) {   // lite: totals only (the Progress card), no records()
  const memo = new Map(), per = y => { const k = mk(y); let m = memo.get(k); if (!m) { const t = tagsOf(k); m = { t, as: /assist/i.test(y.plain) || t.includes("assist"), grp: exInfo(y).group }; memo.set(k, m); } return m; };
  const V = vrows().filter(y => loggedSets(y)), all = V.map(y => ({ y, d: dOf(y) })), sess = new Map(), lifts = new Map(), gymFirst = {}, exFirst = {};
  const marks = ls.get("gl.marks", {}) || {}; all.forEach(o => { o.g = gymOf(o.y, marks); });
  for (const o of all) { const g = o.g, k = keyOf(o.y); if (g && (!gymFirst[g] || o.d < gymFirst[g])) gymFirst[g] = o.d; if (!exFirst[k] || o.d < exFirst[k]) exFirst[k] = o.d; }
  const inR = all.filter(o => o.d >= a && o.d < b), timed = ls.get("gl.sess", {}) || {};
  let ton = 0, sets = 0, reps = 0, nRir = 0, near = 0, nFree = 0, nMach = 0, low = 0, mid = 0, high = 0, single = 0; const groups = {}, exSets = {}, repList = [];
  for (const { y, d, g: gy } of inR) {
    const sk = (y.arch || 0) + "|" + y.week + "|" + y.day, s = sess.get(sk) || { k: sk, d, h: null, ton: 0, sets: 0, rows: [], ats: [], gym: gy, cur: !y.arch, wk: y.week, day: y.day };
    if (d < s.d) s.d = d; const h = atHour(y); if (h != null) { s.h = s.h == null ? h : Math.min(s.h, h); s.ats.push(atMs(y)); }
    s.rows.push(y); sess.set(sk, s);
    const pm = per(y), t = pm.t, fr = t.some(x => FREE.includes(x)), mc = t.some(x => MACH.includes(x)), grp = pm.grp, k = keyOf(y);
    for (const z of y.s) { if (z.reps === "" || !(+z.reps > 0)) continue;
      const r = +z.reps, w = trueLoad(y, sLoad(y, z)) || 0; ton += w * r; s.ton += w * r; sets++; s.sets++; reps += r; repList.push(r);
      if (z.rir !== "" && z.rir != null) { nRir++; if (+z.rir <= 1) near++; }
      if (fr && !mc) nFree++; else if (mc) nMach++;
      if (r <= 3) single++; if (r <= 8) low++; else if (r <= 12) mid++; else high++;
      if (grp) groups[grp] = (groups[grp] || 0) + 1; exSets[k] = (exSets[k] || 0) + 1;
      if (pm.as) continue;
      const L = sLoad(y, z); if (!(L > 0)) continue; const e = e1(L, r), kg = inKg(y, L), li = lifts.get(mk(y)) || { k, y, grp, ss: new Map() }, ps = li.ss.get(sk) || { d, e: 0, all: [] };
      ps.all.push({ w: L, kg, r, y }); if (e > ps.e) Object.assign(ps, { e, w: L, kg, r, y }); li.ss.set(sk, ps); lifts.set(mk(y), li); }
  }
  const S = [...sess.values()].sort((x, y) => x.d - y.d);
  for (const s of S) {   // minutes: the session timer when it ran (this block), else first to last "Done at" stamp + one exercise
    const m = s.cur ? sessMins(timed[s.wk + "|" + s.day]) : null;
    s.mins = m || (s.ats.length > 1 ? Math.min(240, Math.round((Math.max(...s.ats) - Math.min(...s.ats)) / 6e4) + 6) : null); }
  // weeks with training (Monday start); ill weeks neither count nor end a run (Part 4.1)
  const wks = [...new Set(S.map(s => isoDay(monday(s.d))))].sort(), ill = illSet();
  let run = 0, best = { n: 0 }, prev = null, cur = null;
  for (const w of wks) { const d = new Date(w + "T12:00:00");
    let gap = prev ? Math.round((d - prev) / (7 * DAY)) : 99;
    if (prev && gap > 1) { let ok = true; for (let k = 1; k < gap; k++) if (!ill.has(isoDay(monday(new Date(prev.getTime() + k * 7 * DAY))))) { ok = false; break; } if (ok) gap = 1; }
    if (gap === 1) run++; else { run = 1; cur = d; }
    if (run > best.n) best = { n: run, from: cur, to: d }; prev = d; }
  const months = MON.map(() => ({ n: 0, ton: 0 })); S.forEach(s => { const m = months[s.d.getMonth()]; m.n++; m.ton += s.ton; });
  const L = [...lifts.values()].map(li => { const ss = [...li.ss.values()].sort((x, y) => x.d - y.d), top = ss.reduce((p, q) => q.e > p.e ? q : p, ss[0]); return Object.assign(li, { ss, top, e: e1(rankKg(top), top.r), n: ss.length }); });
  const hrs = S.filter(s => s.h != null).map(s => s.h), dow = [0, 0, 0, 0, 0, 0, 0]; S.forEach(s => dow[(s.d.getDay() + 6) % 7]++);
  const gymN = {}; S.forEach(s => { if (s.gym) gymN[s.gym] = (gymN[s.gym] || 0) + 1; });
  const recs = lite ? [] : records().filter(r => r.kind === "best" && r.top && (d => d >= a && d < b)(dOf(r.y)));
  const minsT = S.reduce((x, s) => x + (s.mins || 0), 0), nTimed = S.filter(s => s.mins).length;
  return { a, b, S, n: S.length, ton, sets, reps, nRir, near, nFree, nMach, low, mid, high, single, groups, exSets, repList, wks, run: best, months, L, hrs, dow, gymN, gymFirst, exFirst, recs, minsT, nTimed };
}

/* ===== AF46 pieces ===== */
// the gym of a row: rowGym() (a machine variant's gym, the day's gym mark, the main gym); app.js reads day marks for this block
// only, so an earlier block's row on the main gym takes the mark kept for its date
const gymOf = (y, marks) => { const g = rowGym(y), m = y.arch && g === (settings.gymMain || "") ? marks[isoDay(dateForIndex(dIndexOf(y)))] : null; return (m && m.gym) || g; };
const gymName = id => (gyms().find(g => g.id === id) || {}).name || "";
const liftName = li => nice(li.k);
const topTxt = p => fmtL(mk(p.y), p.w) + " × " + p.r;
function bestLifts(st) {   // the strongest lift of each muscle group (so five leg machines do not fill the list), then by sessions
  const by = {}; st.L.filter(li => li.n >= 1).forEach(li => { const g = li.grp || li.k; if (!by[g] || li.e > by[g].e) by[g] = li; });
  return Object.values(by).sort((x, y) => y.n - x.n || y.e - x.e).slice(0, 5);
}
function jumps(st) {   // first two sessions of a lift on one machine against its best later in the year; 3+ sessions over 3+ weeks
  return st.L.filter(li => li.n >= 3 && li.ss[li.n - 1].d - li.ss[0].d >= 21 * DAY).map(li => {
    const first = li.ss.slice(0, 2).reduce((p, q) => q.e > p.e ? q : p), later = li.ss.slice(2).reduce((p, q) => q.e > p.e ? q : p);
    return { li, first, later, p: (later.e / first.e - 1) * 100 }; }).filter(j => j.p >= 1).sort((x, y) => y.p - x.p).filter((j, i, J) => J.findIndex(x => x.li.k === j.li.k) === i);
}
const TOD = [["Before 9:00", 0, 9], ["9:00 to 12:00", 9, 12], ["12:00 to 17:00", 12, 17], ["17:00 to 20:00", 17, 20], ["After 20:00", 20, 24]];
const todOf = h => TOD.findIndex(t => h >= t[1] && h < t[2]);
const DOW = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
function cardsIn(a, b) {   // badges (the app's cards) earned in the range, by the day the phone saw them earned
  const when = ls.get("gl.badgeWhen", {}) || {};
  return badges().filter(x => x[2] && when[x[1]] && (d => d >= a && d < b)(new Date(when[x[1]] + "T12:00:00"))).sort((x, y) => (y[3] || 0) - (x[3] || 0));
}
function wear(a, b) {
  if (!G.D || !G.D.daily) return null; let steps = 0, sl = 0, ns = 0, nd = 0;
  for (let i = 0; i < G.D.daily.length; i++) { const d = dateForIndex(i); if (d < a || d >= b) continue; const s = num(dval(i, "AX")), z = num(dval(i, "AC")); if (s) { steps += s; nd++; } if (z) { sl += z; ns++; } }
  return steps || ns ? { steps, nd, sleep: ns ? sl / ns : null, ns } : null;
}

/* ===== AF47 training type: four scales from the Log (16 types) and traits, each with the numbers that earned it ===== */
const TYPES = {
  HFLS: ["The Iron Purist", "Heavy sets on free weights, the same core lifts, week after week."],
  HFLW: ["The Peak Hunter", "Heavy sets on free weights and a short list of lifts, trained in strong blocks."],
  HFXS: ["The Barbell Scholar", "Heavy free-weight work spread over many lifts, week after week."],
  HFXW: ["The Raider", "Heavy free-weight work over many lifts, in strong blocks."],
  HMLS: ["The Engine", "Heavy sets on machines and cables, the same list, week after week."],
  HMLW: ["The Piston", "Heavy machine work on a short list of lifts, in strong blocks."],
  HMXS: ["The Heavy Collector", "Heavy sets on a long list of machines, week after week."],
  HMXW: ["The Storm Front", "Heavy sets on many machines, in strong blocks."],
  VFLS: ["The Sculptor", "Higher-rep sets on free weights, the same lifts, week after week."],
  VFLW: ["The Tide", "Higher-rep free-weight work on a short list, in strong blocks."],
  VFXS: ["The Craftsman", "Higher-rep free-weight work over many lifts, week after week."],
  VFXW: ["The Wanderer", "Higher-rep free-weight work over many lifts, in strong blocks."],
  VMLS: ["The Grinder", "Higher-rep sets on the same machines, week after week."],
  VMLW: ["The Pump Chaser", "Higher-rep machine work on a short list, in strong blocks."],
  VMXS: ["The Machine Collector", "Higher-rep sets on a long list of machines, week after week."],
  VMXW: ["The Gym Explorer", "Higher-rep sets on many machines, in strong blocks."]
};
function persona(st) {
  if (st.n < 6) return null;
  const kit = st.nFree + st.nMach, top8 = Object.values(st.exSets).sort((x, y) => y - x).slice(0, 8).reduce((x, y) => x + y, 0), nEx = Object.keys(st.exSets).length;
  const span = st.wks.length ? Math.round((new Date(st.wks[st.wks.length - 1]) - new Date(st.wks[0])) / (7 * DAY)) + 1 : 0, wkShare = span ? st.wks.length / span : 0;
  const ax = [
    { l: ["Heavy", "Volume"], v: pct(st.low, st.sets), c: pct(st.low, st.sets) >= 50 ? "H" : "V", why: `${pct(st.low, st.sets)}% of your sets were 8 reps or fewer, and ${pct(st.high, st.sets)}% were 13 or more.` },
    { l: ["Free weights", "Machines"], v: pct(st.nFree, kit), c: kit && st.nFree >= st.nMach ? "F" : "M", why: kit ? `${pct(st.nFree, kit)}% of your sets were with bars, dumbbells or no equipment, and ${pct(st.nMach, kit)}% on machines and cables.` : "No kit is set for your exercises yet." },
    { l: ["Same lifts", "Many lifts"], v: pct(top8, st.sets), c: pct(top8, st.sets) >= 60 ? "L" : "X", why: `Your 8 most-done exercises took ${pct(top8, st.sets)}% of your sets. You did ${plural(nEx, "different exercise")}.` },
    { l: ["Steady", "Blocks"], v: Math.round(wkShare * 100), c: wkShare >= 0.75 ? "S" : "W", why: wkShare >= 0.75 ? `You trained in ${st.wks.length} of the ${span} weeks from your first session of the year to your last.` : `You trained in ${plural(st.wks.length, "week")}, in blocks${u18() ? "" : " of up to " + plural(st.run.n, "week")}.` }];
  // the dot: left = the first word; each scale's cut-off (50, 50, 60, 75%) sits in the middle
  ax.forEach((x, i) => { const t = [50, 50, 60, 75][i]; x.i = i; x.m = x.v < t ? x.v / t * 50 : 50 + (x.v - t) / (100 - t) * 50; });
  const code = ax.map(x => x.c).join(""), t = TYPES[code];
  // traits: each needs a real share of the year; the numbers that earned it go with it
  const tr = [], hrs = st.hrs, S = st.S, add = (n, ok, line, w) => { if (ok) tr.push({ n, line, w }); };
  const nH = hrs.length, early = hrs.filter(h => h < 9).length, late = hrs.filter(h => h >= 20).length, lunch = hrs.filter(h => h >= 11.5 && h < 14).length;
  add("Early Bird", nH >= 5 && early / nH >= 0.4, `${pct(early, nH)}% of your timed sessions started before 9:00. The earliest started at ${nH ? hm(Math.min(...hrs)) : ""}.`, early / Math.max(1, nH));
  add("Night Owl", nH >= 5 && late / nH >= 0.3, `${pct(late, nH)}% of your timed sessions started at 20:00 or later. The latest started at ${nH ? hm(Math.max(...hrs)) : ""}.`, late / Math.max(1, nH));
  add("Lunch Lifter", nH >= 5 && lunch / nH >= 0.3, `${pct(lunch, nH)}% of your timed sessions started between 11:30 and 14:00.`, lunch / Math.max(1, nH));
  const we = st.dow[5] + st.dow[6]; add("Weekend Regular", we / st.n >= 0.4, `${pct(we, st.n)}% of your sessions were on a Saturday or Sunday.`, we / st.n);
  add("Close to the Limit", st.nRir >= 30 && st.near / st.nRir >= 0.35, `${pct(st.near, st.nRir)}% of the sets you rated ended with 0 or 1 reps left.`, st.near / Math.max(1, st.nRir));
  const mEx = new Set(st.L.filter(li => tagsOf(mk(li.y)).some(x => MACH.includes(x))).map(li => li.k)).size;
  add("Machine Collector", mEx >= 15, `You trained on ${mEx} different machines and cable stations.`, mEx / 30);
  add("Record Hunter", st.recs.length >= Math.max(5, st.n / 3), `You set ${plural(st.recs.length, "new best")} in ${plural(st.n, "session")}.`, st.recs.length / st.n);
  const tm = S.filter(s => s.mins), avg = tm.length ? tm.reduce((x, s) => x + s.mins, 0) / tm.length : 0;
  add("Long Hauler", tm.length >= 5 && avg >= 75, `Your timed sessions took ${Math.round(avg)} minutes on average.`, avg / 120);
  add("Quick Hitter", tm.length >= 5 && avg > 0 && avg <= 45, `Your timed sessions took ${Math.round(avg)} minutes on average.`, 1 - avg / 90);
  const leg = LEGS.reduce((x, g) => x + (st.groups[g] || 0), 0), gs = Object.values(st.groups).reduce((x, y) => x + y, 0);
  add("Leg Day Loyalist", gs >= 100 && leg / gs >= 0.4, `${pct(leg, gs)}% of your sets were for your legs.`, leg / gs);
  add("Arm Day Regular", gs >= 100 && (st.groups.Arms || 0) / gs >= 0.2, `${pct(st.groups.Arms || 0, gs)}% of your sets were for your arms.`, (st.groups.Arms || 0) / gs);
  add("Heavy Singles", st.sets >= 50 && st.single / st.sets >= 0.1, `${pct(st.single, st.sets)}% of your sets were 1 to 3 reps.`, st.single / st.sets);
  const nG = Object.keys(st.gymN).length; add("Globetrotter", nG >= 3, `You trained at ${nG} different gyms.`, nG / 5);
  add("Home Ground", nG === 1 && st.n >= 30, `All ${st.n} sessions were at ${gymName(Object.keys(st.gymN)[0]) || "one gym"}.`, 0.5);
  add("Rep Counter", st.reps >= 20000, `You logged ${n0(st.reps)} reps.`, st.reps / 50000);
  const fav = st.dow.indexOf(Math.max(...st.dow)); add(DOW[fav] + " Starter", fav === 0 && st.dow[0] / st.n >= 0.25, `${pct(st.dow[0], st.n)}% of your sessions were on a Monday.`, st.dow[0] / st.n);
  if (!u18() && st.run.n >= 8) add("Long Run", true, `Your longest run was ${st.run.n} weeks in a row with training.`, st.run.n / 52);
  tr.sort((x, y) => y.w - x.w);
  return { code, name: t[0], desc: t[1], ax, tr: tr.slice(0, 6) };
}

/* ===== AF173 quiz: three questions, each before its answer page ===== */
const shuf = (arr, seed) => arr.map((v, i) => [v, Math.sin(seed * 9301 + i * 49297) % 1]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
function quiz(st, J) {
  const q = [];
  if (J.length >= 3) q.push({ at: "jump", q: "Which lift went up most this year?", ok: liftName(J[0].li), o: shuf([J[0], J[1], J[2]].map(j => liftName(j.li)), st.a.getFullYear()), a: `${liftName(J[0].li)}: up ${Math.round(J[0].p)}%, from ${topTxt(J[0].first)} to ${topTxt(J[0].later)}.` });
  const ms = st.months.map((m, i) => [i, m.n]).filter(m => m[1]).sort((x, y) => y[1] - x[1]);
  if (ms.length >= 3 && ms[0][1] > ms[1][1]) q.push({ at: "months", q: "Which month did you train the most?", ok: MON[ms[0][0]], o: shuf([ms[0], ms[1], ms[ms.length - 1]].map(m => MON[m[0]]), st.a.getFullYear() + 1), a: `${MON[ms[0][0]]}, with ${plural(ms[0][1], "session")}.` });
  const b3 = [0, 0, 0]; st.hrs.forEach(h => b3[h < 12 ? 0 : h < 17 ? 1 : 2]++); const B3 = ["Morning", "Afternoon", "Evening"], top = b3.indexOf(Math.max(...b3));
  if (st.hrs.length >= 5 && b3.filter(x => x === b3[top]).length === 1) q.push({ at: "type", q: "What time of day did you train most?", ok: B3[top], o: B3, a: `${B3[top]}: ${pct(b3[top], st.hrs.length)}% of your timed sessions started ${["before 12:00", "between 12:00 and 17:00", "at 17:00 or later"][top]}.` });
  else { const ex = Object.entries(st.exSets).sort((x, y) => y[1] - x[1]);
    if (ex.length >= 3) q.push({ at: "type", q: "Which exercise did you do the most sets of?", ok: nice(ex[0][0]), o: shuf(ex.slice(0, 3).map(e => nice(e[0])), st.a.getFullYear() + 2), a: `${nice(ex[0][0])}, with ${plural(ex[0][1], "set")}.` }); }
  return q;
}

/* ===== pages: one object drives the screen and the share picture =====
   { c: colour, k: small line, big, u: line under the number, l: sentence, list: [[name, value]], bars, x: extra HTML (screen only), q: quiz } */
const C = { o: ["#FF5A1F", "#121212"], c: ["#19D3DA", "#121212"], p: ["#FF2E7E", "#121212"], a: ["#E8A100", "#121212"], d: ["#121212", "#ECE8DF"], t: ["", ""] };
function yearPages() {
  const Y = yrOf(), a = new Date(Y, 0, 1), b = new Date(Y + 1, 0, 1), st = stats(a, b), sofar = today0() < new Date(Y, 11, 1), lbl = sofar ? Y + " so far" : String(Y);
  const P = [{ id: "cover", c: "d", k: "Year in Iron", big: String(Y), u: sofar ? "so far" : "", l: st.n ? `You logged ${plural(st.n, "session")} in ${lbl}. ${tapWord(1)} the right side to go on.` : `No sessions are logged in ${Y} yet. Your recap fills in as you log.` }];
  if (!st.n) return { Y, st, P: P.concat(goalPages()) };
  const J = jumps(st), Q = quiz(st, J), qAt = id => Q.filter(q => q.at === id).map(q => ({ id: "q-" + id, c: "t", k: "Quick question", big: "", l: q.q, q }));
  P.push({ id: "total", c: "o", k: "Total lifted", big: n0(st.ton), u: "kg", l: `You moved ${n0(st.ton / 1000)} tonnes over ${plural(st.sets, "set")} and ${plural(st.reps, "rep")}.` });
  const hrs = st.minsT / 60, fav = st.dow.indexOf(Math.max(...st.dow));
  P.push({ id: "sessions", c: "t", k: "Sessions", big: n0(st.n), u: st.n === 1 ? "session" : "sessions", l: `You trained in ${plural(st.wks.length, "week")} of ${lbl}. ${DOW[fav]} was your most common day.`,
    list: [["Hours timed", st.nTimed ? (hrs < 10 ? fmtKg(hrs) : n0(hrs)) + " h over " + plural(st.nTimed, "session") : "No timed sessions"], ["New bests", n0(st.recs.length)], ["Exercises", n0(Object.keys(st.exSets).length)]] });
  if (!u18() && st.run.n >= 2) P.push({ id: "run", needs: "adult", c: "c", k: "Longest run of weeks", big: String(st.run.n), u: "weeks in a row with training", l: `From the week of ${dd(st.run.from)} to the week of ${dd(st.run.to)}. Weeks you marked as ill did not end the run.` });
  P.push(...qAt("jump"));
  const BL = bestLifts(st); if (BL.length) P.push({ id: "best", c: "t", k: "Best lifts", big: "", l: `Your top set on the strongest lift of each muscle group in ${lbl}.`, list: BL.map(li => [liftName(li), topTxt(li.top)]) });
  if (J.length) P.push({ id: "jump", c: "a", k: "Biggest jumps", big: "+" + Math.round(J[0].p) + "%", u: liftName(J[0].li), l: `From ${topTxt(J[0].first)} in ${MON[J[0].first.d.getMonth()]} to ${topTxt(J[0].later)} in ${MON[J[0].later.d.getMonth()]}.`, list: J.slice(1, 4).map(j => [liftName(j.li), "+" + Math.round(j.p) + "%"]) });
  P.push(...qAt("months"));
  const mx = Math.max(...st.months.map(m => m.n)), bm = st.months.findIndex(m => m.n === mx);
  P.push({ id: "months", c: "t", k: "Month by month", big: "", l: `${MON[bm]} was your busiest month, with ${plural(mx, "session")}.`, bars: st.months.map(m => m.n), bl: MON.map(m => m[0]) });
  const gs = Object.entries(st.gymN).filter(g => gymName(g[0])).sort((x, y) => y[1] - x[1]);
  if (gs.length) P.push({ id: "gyms", c: "p", k: "Places trained", big: String(gs.length), u: gs.length === 1 ? "gym" : "gyms", l: `Most of your sessions were at ${gymName(gs[0][0])}: ${plural(gs[0][1], "session")}.`, list: gs.slice(0, 5).map(g => [gymName(g[0]), plural(g[1], "session")]) });
  const cd = cardsIn(a, b); if (cd.length) P.push({ id: "cards", c: "d", k: "Cards pulled", big: String(cd.length), u: cd.length === 1 ? "badge earned" : "badges earned", l: `The rarest: ${cd[0][1]} (${RARITY_N[cd[0][3] || 0]}).`, list: cd.slice(0, 5).map(x => [x[1], RARITY_N[x[3] || 0]]), rc: cd.slice(0, 5).map(x => rarityCol(x[3] || 0)) });
  const w = wear(a, b); if (w && w.steps) P.push({ id: "wear", needs: "wearable", c: "c", k: "From your wearable", big: n0(w.steps), u: "steps", l: `Over ${plural(w.nd, "day")} with steps.${w.sleep ? " Your average sleep was " + fmtKg(w.sleep) + " hours a night." : ""}` });
  P.push(...qAt("type"));
  const pe = persona(st);
  if (pe) { P.push({ id: "type", c: "p", k: "Your training type", big: pe.name, u: pe.code.split("").join(" · "), l: pe.desc, ax: pe.ax });
    if (pe.tr.length) P.push({ id: "traits", c: "t", k: "Your traits", big: "", l: `${plural(pe.tr.length, "trait")} from how you trained in ${lbl}.`, list: pe.tr.map(t => [t.n, t.line]) }); }
  else P.push({ id: "type", c: "p", k: "Your training type", big: "Not yet", l: `Your training type needs 6 sessions in ${Y}. You have ${st.n}.` });
  P.push({ id: "sum", c: "d", k: "Year in Iron " + lbl, big: n0(st.ton), u: "kg lifted", l: pe ? pe.name + "." : "", list: [["Sessions", n0(st.n)], ["Weeks with training", n0(st.wks.length)], ["New bests", n0(st.recs.length)], ...(J.length ? [["Biggest jump", liftName(J[0].li) + " +" + Math.round(J[0].p) + "%"]] : [])] });
  return { Y, st, P: P.concat(goalPages()).filter(p => !p.needs || can(p.needs)) };
}

/* ===== AF171 best five of a month ===== */
let bfMonth = null;
function bestFive(mo) {
  const a = new Date(mo.getFullYear(), mo.getMonth(), 1), b = new Date(mo.getFullYear(), mo.getMonth() + 1, 1), st = stats(a, b), M = MON[a.getMonth()] + " " + a.getFullYear(), C5 = [];
  const seen = new Set();
  st.recs.map(r => ({ r, e: e1(r.top.w, r.top.r) })).sort((x, y) => y.e - x.e).forEach(({ r }) => { const k = keyOf(r.y); if (seen.has(k) || seen.size >= 3) return; seen.add(k);
    C5.push({ s: 100 - seen.size, d: dOf(r.y), k: "New best", big: fmtL(mk(r.y), r.top.w) + " × " + r.top.r, u: nice(k), l: `A new best on ${nice(k)}, on ${ddw(dOf(r.y))}.` }); });
  const ng = Object.keys(st.gymN).filter(g => gymName(g) && st.gymFirst[g] >= a && st.gymFirst[g] < b);
  ng.slice(0, 1).forEach(g => C5.push({ s: 96, d: st.gymFirst[g], k: "New gym", big: gymName(g), u: "", l: `Your first session at ${gymName(g)}, on ${ddw(st.gymFirst[g])}.` }));
  const big = st.S.reduce((p, s) => !p || s.ton > p.ton ? s : p, null);
  if (big && big.ton > 0) C5.push({ s: 95, d: big.d, k: "Biggest session", big: n0(big.ton), u: "kg", l: `Your biggest session of the month: ${plural(big.sets, "set")} on ${ddw(big.d)}.` });
  const heavy = st.L.map(li => li.top).reduce((p, q) => heavier(q, p) ? q : p, null);
  if (heavy && !st.recs.some(r => keyOf(r.y) === keyOf(heavy.y))) C5.push({ s: 70, d: heavy.d, k: "Heaviest set", big: topTxt(heavy), u: nice(keyOf(heavy.y)), l: `Your heaviest set of the month, on ${ddw(heavy.d)}.` });
  const wk = {}; st.S.forEach(s => { const k = isoDay(monday(s.d)); wk[k] = (wk[k] || 0) + 1; }); const bw = Object.entries(wk).sort((x, y) => y[1] - x[1])[0];
  if (bw && bw[1] >= 3) C5.push({ s: 65, d: new Date(bw[0] + "T12:00:00"), k: "Busiest week", big: String(bw[1]), u: "sessions", l: `${bw[1]} sessions in the week of ${dd(new Date(bw[0] + "T12:00:00"))}.` });
  const fresh = st.L.filter(li => st.exFirst[li.k] >= a && st.exFirst[li.k] < b).sort((x, y) => y.e - x.e)[0];
  if (fresh) C5.push({ s: 60, d: st.exFirst[fresh.k], k: "First time", big: nice(fresh.k), u: "", l: `You tried ${nice(fresh.k)} for the first time on ${ddw(st.exFirst[fresh.k])}. Best set: ${topTxt(fresh.top)}.` });
  if (st.reps) C5.push({ s: 50, d: b, k: "The month in reps", big: n0(st.reps), u: "reps", l: `${plural(st.n, "session")} and ${n0(st.ton)} kg in ${MON[a.getMonth()]}.` });
  const five = C5.sort((x, y) => y.s - x.s).slice(0, 5).sort((x, y) => x.d - y.d);
  const P = [{ id: "bf-cover", c: "d", k: "Best five", big: MON[a.getMonth()], u: String(a.getFullYear()), l: st.n ? `The ${five.length === 5 ? "five" : five.length} best moments from ${plural(st.n, "session")} in ${M}.` : `No sessions are logged in ${M}.`, mo: true }];
  five.forEach((m, i) => P.push(Object.assign({ id: "bf-" + (i + 1), c: "ocpao"[i % 5] }, m, { k: (i + 1) + " of " + five.length + " · " + m.k })));
  if (five.length) P.push({ id: "bf-sum", c: "d", k: "Best five · " + M, big: "", l: `${plural(st.n, "session")} in ${M}.`, list: five.map(m => [m.k, m.big + (m.u && m.u !== m.big ? " " + m.u : "")]) });
  return { M, P };
}

/* ===== AF170 goals for next year: three goals in settings.yrGoals[year], progress from the Log during that year ===== */
const GK = [["lift", "Lift a weight"], ["weeks", "Train in a number of weeks"], ["sess", "Log a number of sessions"], ["ton", "Lift a total in tonnes"], ["text", "My own words"]];
const goalsOf = y => ((settings.yrGoals || {})[y] || []).filter(g => g && g.k);
const gLabel = g => g.k === "lift" ? `${nice(g.ex)} ${fmtKg(g.kg)} kg × ${g.r || 1}` : g.k === "weeks" ? `Train in ${g.n} weeks` : g.k === "sess" ? `Log ${g.n} sessions` : g.k === "ton" ? `Lift ${n0(g.n)} tonnes in total` : String(g.t || "");
function gProg(g, Y, st) {
  st = st || stats(new Date(Y, 0, 1), new Date(Y + 1, 0, 1));
  if (g.k === "lift") { const li = st.L.filter(l => l.k.toLowerCase() === String(g.ex || "").toLowerCase() || nice(l.k).toLowerCase() === String(g.ex || "").toLowerCase());
    let best = null; li.forEach(l => l.ss.forEach(s => s.all.forEach(p => { if (heavier(p, best)) best = p; })));   // every set, not only the top set of a session
    const done = li.some(l => l.ss.some(s => s.all.some(p => p.kg >= g.kg && p.r >= (g.r || 1))));
    return { done, t: best ? `Best so far in ${Y}: ${topTxt(best)}.` : `Not logged in ${Y} yet.`, p: best ? Math.min(1, best.kg / g.kg) : 0 }; }
  const have = g.k === "weeks" ? st.wks.length : g.k === "sess" ? st.n : g.k === "ton" ? st.ton / 1000 : 0;
  if (g.k === "text") return { done: !!g.done, t: g.done ? "Marked as done." : "", p: g.done ? 1 : 0 };
  return { done: have >= g.n, t: `${n0(have)} of ${n0(g.n)} so far in ${Y}.`, p: Math.min(1, have / g.n) };
}
// the year that ends keeps its goals in view, with their result, while the form is already for the next year
function goalPast(Y = yrOf()) { const gs = goalsOf(Y); if (Y === goalYr() || !gs.length || CV()) return [];
  const st = stats(new Date(Y, 0, 1), new Date(Y + 1, 0, 1), 1), R = gs.map(g => gProg(g, Y, st));
  return [{ id: "goals-past", c: "t", k: Y + " goals", big: "", l: `${R.filter(r => r.done).length} of ${gs.length} done.`, list: gs.map((g, i) => [gLabel(g), g.k === "text" ? R[i].t : (R[i].done ? "Done. " : "") + R[i].t]), own: Y }]; }
const goalPages = () => [...goalPast(), { id: "goals", c: "t", k: goalYr() + " goals", big: "", l: `Set up to 3 goals for ${goalYr()}. The app checks them against your Log during the year.`, goals: true }];
let gDraft = null;
function goalsHTML() {
  const Y = goalYr(), saved = goalsOf(Y); if (!gDraft) gDraft = [0, 1, 2].map(i => Object.assign({ k: "" }, saved[i] || {}));
  const names = [...new Set(vrows().filter(loggedSets).map(keyOf))].sort();
  const st = saved.length ? stats(new Date(Y, 0, 1), new Date(Y + 1, 0, 1)) : null;
  return `<form class="rc-goals" data-rcgoals novalidate><datalist id="rc-exl">${names.slice(0, 300).map(n => `<option value="${esc(nice(n))}">`).join("")}</datalist>${gDraft.map((g, i) => {
    const f = (k, l, v, t, x) => `<label class="rc-f"><span>${l}</span><input data-g="${i}" data-f="${k}" type="${t || "number"}" ${t ? "" : 'inputmode="decimal" min="0"'} value="${esc(v ?? "")}"${x || ""}></label>`;
    const pr = saved[i] && saved[i].k && st ? gProg(saved[i], Y, st) : null;
    return `<fieldset class="rc-g"><legend>Goal ${i + 1}</legend><select data-g="${i}" data-f="k" aria-label="Goal ${i + 1} type"><option value="">No goal</option>${GK.map(([v, l]) => `<option value="${v}"${g.k === v ? " selected" : ""}>${l}</option>`).join("")}</select>
      ${g.k === "lift" ? f("ex", "Exercise", g.ex ? nice(g.ex) : "", "text", ' list="rc-exl" autocomplete="off"') + `<div class="rc-2">${f("kg", "kg", g.kg)}${f("r", "Reps", g.r || 1)}</div>` : g.k === "weeks" ? f("n", "Weeks", g.n) : g.k === "sess" ? f("n", "Sessions", g.n) : g.k === "ton" ? f("n", "Tonnes", g.n) : g.k === "text" ? f("t", "Your goal", g.t, "text", ' maxlength="80"') : ""}
      ${pr ? `<p class="rc-gp${pr.done ? " ok" : ""}"><i style="--p:${pr.p.toFixed(2)}"></i>${pr.done ? "Done. " : ""}${esc(pr.t)}${saved[i].k === "text" ? ` <button type="button" class="rc-lnk" data-rcdone="${i}" data-t="${esc(saved[i].t)}" data-v="${saved[i].done ? "" : 1}">${saved[i].done ? "Mark as not done" : "Mark as done"}</button>` : ""}</p>` : ""}</fieldset>`; }).join("")}
    <p class="rc-err" role="alert"></p><div class="rc-row"><button type="submit" class="btn">Save goals</button>${saved.length ? `<button type="button" class="btn alt" data-rcshare>Share card</button>` : ""}</div></form>`;
}
function goalsSave(form) {
  const Y = goalYr(), out = [], err = [];
  gDraft.forEach((g, i) => { if (!g.k) return; const n = +g.n;
    if (g.k === "lift") { if (!String(g.ex || "").trim() || !(+g.kg > 0)) return err.push(`Goal ${i + 1}: add the exercise and a weight in kg.`); out.push({ k: "lift", ex: String(g.ex).trim().slice(0, 60), kg: +g.kg, r: Math.max(1, Math.round(+g.r || 1)) }); }
    else if (g.k === "text") { if (!String(g.t || "").trim()) return err.push(`Goal ${i + 1}: write the goal.`); out.push({ k: "text", t: String(g.t).trim().slice(0, 80), done: !!g.done }); }
    else { if (!(Math.round(n) >= 1) || (g.k === "weeks" && n > 53)) return err.push(`Goal ${i + 1}: add a number${g.k === "weeks" ? " from 1 to 53" : " above 0"}.`); out.push({ k: g.k, n: Math.round(n) }); } });
  const e = form.querySelector(".rc-err"); if (err.length) { e.textContent = err.join(" "); return false; }
  settings.yrGoals = Object.assign({}, settings.yrGoals, { [Y]: out }); saveSettings(); gDraft = null; return true;
}

/* ===== the story: full screen on a phone, a 9:16 frame in the middle of a PC screen ===== */
let cur = null;   // { kind, P, i, title, opener }
const titleOf = p => p.own && cur.kind === "goals" ? p.k : cur.title;   // the goals button opens two years
function open(kind, opener) {
  gDraft = null; css();
  const t = today0(); if (kind === "five") bfMonth = new Date(t.getFullYear(), t.getMonth() - (t.getDate() <= 7 ? 1 : 0), 1);
  const r = kind === "year" ? yearPages() : kind === "five" ? bestFive(bfMonth) : { P: goalPages().reverse(), Y: goalYr() };
  cur = { kind, P: r.P, i: 0, title: kind === "year" ? "Year in Iron " + r.Y : kind === "five" ? "Best five of " + r.M : goalYr() + " goals", opener: opener || document.activeElement, ans: {} };
  let el = $("rcap"); if (!el) { el = document.createElement("div"); el.id = "rcap"; document.body.append(el); }
  el.className = "rc" + (reduce() ? " rc-rm" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", cur.title);
  document.documentElement.classList.add("rc-open"); draw(); const c = el.querySelector("[data-rcx]"); if (c) c.focus();
}
function close() { const el = $("rcap"); if (el) el.remove(); document.documentElement.classList.remove("rc-open"); const o = cur && cur.opener; cur = null; if (o && o.focus && document.contains(o)) o.focus(); }
function go(d) { if (!cur) return; const i = Math.max(0, Math.min(cur.P.length - 1, cur.i + d)); if (i === cur.i) return; cur.i = i; draw(d); }
function pageHTML(p) {
  const [bg, ink] = C[p.c] || C.t, q = p.q, an = cur.ans[p.id];
  let x = "";
  if (p.mo) x += `<div class="rc-row rc-mo"><button type="button" class="rc-chip" data-rcmo="-1" aria-label="Month before">‹ Month before</button><button type="button" class="rc-chip" data-rcmo="1" aria-label="Month after"${bfMonth >= new Date(today0().getFullYear(), today0().getMonth(), 1) ? " disabled" : ""}>Month after ›</button></div>`;
  if (q) x += `<div class="rc-q" role="group" aria-label="${esc(q.q)}">${q.o.map(o => `<button type="button" class="rc-opt${an ? (o === q.ok ? " ok" : o === an ? " no" : "") : ""}" data-rcq="${esc(o)}"${an ? ' aria-disabled="true"' : ""}>${esc(o)}${an && o === q.ok ? " ✓" : ""}</button>`).join("")}</div>
    <p class="rc-ans" aria-live="polite">${an ? (an === q.ok ? "Right. " : an === "-" ? "" : "Not this time. ") + esc(q.a) : `<button type="button" class="rc-lnk" data-rcq="-">Show the answer</button>`}</p>`;
  if (p.bars) { const m = Math.max(1, ...p.bars); x += `<div class="rc-bars" role="img" aria-label="${esc(p.bars.map((v, i) => MON[i] + " " + v).join(", "))}">${p.bars.map((v, i) => `<span><i style="--h:${(v / m).toFixed(3)};--d:${i * 45}ms"></i><b>${v || ""}</b><em>${p.bl[i]}</em></span>`).join("")}</div>`; }
  if (p.ax) x += `<div class="rc-ax">${p.ax.map(a => `<div><p>${a.l.map((l, k) => `<b class="${"HFLS"[a.i] === a.c === !k ? "on" : ""}">${l}</b>`).join("")}</p><i style="--p:${(1 - a.m / 100).toFixed(2)}"></i><small>${esc(a.why)}</small></div>`).join("")}</div>`;
  if (p.own) x += goalsOf(p.own).map((g, i) => g.k === "text" ? `<button type="button" class="rc-chip" data-rcdone="${i}" data-t="${esc(g.t)}" data-v="${g.done ? "" : 1}" data-y="${p.own}">Mark as ${g.done ? "not " : ""}done: ${esc(gLabel(g))}</button>` : "").join("");
  if (p.goals) x += goalsHTML();
  const list = p.list ? `<ol class="rc-list">${p.list.map((r, i) => `<li${p.rc ? ` style="--rc:${p.rc[i]}"` : ""}><b>${esc(r[0])}</b><span>${esc(r[1])}</span></li>`).join("")}</ol>` : "";
  const bigN = p.id !== "cover" && /^[\d,]+$/.test(p.big || "") ? ` data-n="${p.big.replace(/,/g, "")}"` : "";
  return `<section class="rc-pg rc-${p.c}" style="${bg ? `--pb:${bg};--pi:${ink}` : ""}" data-id="${p.id}">
    <p class="rc-k">${esc(p.k)}</p>${p.big ? `<h2 class="rc-big${p.big.length > 12 || (!/[\d ]/.test(p.big) && p.big.length > 6) ? " long" : ""}"${bigN}>${esc(p.big)}</h2>` : ""}${p.u ? `<p class="rc-u">${esc(p.u)}</p>` : ""}
    ${q ? `<h2 class="rc-qh">${esc(p.l)}</h2>` : `<p class="rc-l">${esc(p.l)}</p>`}${list}${x}</section>`;
}
function draw(dir) {
  const el = $("rcap"); if (!el || !cur) return; const p = cur.P[cur.i], n = cur.P.length;
  el.innerHTML = `<div class="rc-frame"><div class="rc-seg" aria-hidden="true">${cur.P.map((_, i) => `<i class="${i < cur.i ? "done" : i === cur.i ? "on" : ""}"></i>`).join("")}</div>
    <div class="rc-top"><b>${esc(titleOf(p))}</b><span class="rc-pos">${cur.i + 1} of ${n}</span>${p.goals ? "" : `<button type="button" class="rc-ib" data-rcshare aria-label="Share this page as a picture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg></button>`}<button type="button" class="rc-ib" data-rcx aria-label="Close">✕</button></div>
    <div class="rc-stage${dir ? (dir > 0 ? " in-r" : " in-l") : ""}" data-rcstage>${pageHTML(p)}</div>
    <div class="rc-nav"><button type="button" class="rc-chip" data-rcgo="-1"${cur.i ? "" : " disabled"}>‹ Back</button>${cur.i < n - 1 ? `<button type="button" class="rc-chip" data-rcgo="1">Next ›</button>` : `<button type="button" class="rc-chip" data-rcx>Done</button>`}</div></div>`;
  const b = el.querySelector(".rc-big[data-n]");
  if (b && !reduce() && !b.dataset.ran) { const to = +b.dataset.n, t0 = performance.now(); b.dataset.ran = 1; const step = t => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); b.textContent = n0(to * e); if (k < 1 && document.contains(b)) requestAnimationFrame(step); }; requestAnimationFrame(step); }
}
document.addEventListener("click", ev => {
  const t = ev.target; if (!cur || !$("rcap") || !$("rcap").contains(t)) return;
  const q = t.closest("[data-rcq]"), mo = t.closest("[data-rcmo]"), g = t.closest("[data-rcgo]"), dn = t.closest("[data-rcdone]");
  if (t.closest("[data-rcx]")) return close();
  if (t.closest("[data-rcshare]")) return share();
  if (g) return go(+g.dataset.rcgo);
  if (q) { const p = cur.P[cur.i]; if (!cur.ans[p.id]) { cur.ans[p.id] = q.dataset.rcq; draw(); const a = $("rcap").querySelector(".rc-ans"); if (a) { a.tabIndex = -1; a.focus(); } } return; }
  if (mo) { bfMonth = new Date(bfMonth.getFullYear(), bfMonth.getMonth() + +mo.dataset.rcmo, 1); const r = bestFive(bfMonth); Object.assign(cur, { P: r.P, i: 0, title: "Best five of " + r.M }); $("rcap").setAttribute("aria-label", cur.title); draw(); return; }
  if (dn) { const past = dn.dataset.y, Y = past || goalYr(), gs = goalsOf(Y), own = g => g && g.k === "text" && String(g.t || "") === dn.dataset.t, at = gs[+dn.dataset.rcdone], x = own(at) ? at : gs.find(own), v = !!dn.dataset.v;   // the page can be older than the goals: the button's words count, not its place
    if (x) { settings.yrGoals = Object.assign({}, settings.yrGoals, { [Y]: gs.map(g => g === x ? Object.assign({}, g, { done: v }) : g) }); saveSettings(); }
    if (past) { cur.P[cur.i] = goalPast(+past)[0] || cur.P[cur.i]; render(); } else if (gDraft && (gDraft[+dn.dataset.rcdone] || {}).k === "text") gDraft[+dn.dataset.rcdone].done = v;   // keep unsaved edits to the other goals
    draw(); return; }
  // a tap on the page itself: left third goes back, the rest goes on (as in other story viewers)
  if (t.closest("button, a, input, select, label, textarea, form, .rc-top, .rc-nav")) return;
  const st = t.closest("[data-rcstage]"); if (!st) return; const r = st.getBoundingClientRect(); go(ev.clientX - r.left < r.width / 3 ? -1 : 1);
});
document.addEventListener("keydown", ev => { if (!cur || !$("rcap")) return; if (ev.key === "Escape") { ev.preventDefault(); close(); }
  else if (/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return; else if (ev.key === "ArrowRight") go(1); else if (ev.key === "ArrowLeft") go(-1);
  else if (ev.key === "Tab") { const f = [...$("rcap").querySelectorAll("button:not([disabled]), input, select, [tabindex]")]; if (!f.length) return; const i = f.indexOf(document.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); } else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); } } });
let sx = null; document.addEventListener("pointerdown", ev => { sx = cur && ev.target.closest && ev.target.closest("[data-rcstage]") ? [ev.clientX, ev.clientY] : null; });
document.addEventListener("pointerup", ev => { if (!sx || !cur) return; const dx = ev.clientX - sx[0], dy = ev.clientY - sx[1]; sx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { ev.preventDefault(); go(dx < 0 ? 1 : -1); window.__rcSwiped = Date.now(); } }, true);
document.addEventListener("click", ev => { if (window.__rcSwiped && Date.now() - window.__rcSwiped < 400) { window.__rcSwiped = 0; ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener("input", ev => { const f = ev.target.closest && ev.target.closest("[data-rcgoals] [data-f]"); if (!f || !gDraft) return; const g = gDraft[+f.dataset.g];
  if (f.dataset.f === "k") { gDraft[+f.dataset.g] = { k: f.value }; draw(); const s = $("rcap").querySelector(`select[data-g="${f.dataset.g}"]`); if (s) s.focus(); }
  else g[f.dataset.f] = f.value; });
document.addEventListener("submit", ev => { const f = ev.target.closest && ev.target.closest("[data-rcgoals]"); if (!f) return; ev.preventDefault(); if (goalsSave(f)) { draw(); const e = $("rcap").querySelector(".rc-err"); if (e) e.textContent = "Saved."; render(); } });
addEventListener("hashchange", () => { if (cur) close(); });

/* ===== share picture: 1080 x 1920 PNG drawn on a canvas from the same page object ===== */
async function share() {
  if (!cur) return; const p = cur.P[cur.i], W = 1080, H = 1920, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  try { await Promise.all(["400 120px 'Dela Gothic One'", "700 30px 'Space Mono'", "600 40px Inter"].map(f => document.fonts.load(f))); } catch (e) {}
  const dark = getComputedStyle(document.documentElement).colorScheme.includes("dark") && !document.documentElement.matches("[data-theme=light]");
  const [bg, ink] = p.goals ? C.d : (C[p.c] || C.t)[0] ? C[p.c] : dark ? C.d : ["#F7F4ED", "#121212"];
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = ink; g.textBaseline = "alphabetic";
  const T = (s, x, y, f, col, al) => { g.font = f; g.fillStyle = col || ink; g.textAlign = al || "left"; g.fillText(s, x, y); };
  let end = 0; const wrap = (s, x, y, mw, lh, f, col) => { g.font = f; let line = ""; for (const w of String(s).split(" ")) { const t = line ? line + " " + w : w; if (g.measureText(t).width > mw && line) { T(line, x, y, f, col); y += lh; line = w; } else line = t; } if (line) { T(line, x, y, f, col); y += lh; } end = g.measureText(line).width; return y; };
  const fit = (s, mw, max) => { let z = max; do { g.font = `400 ${z}px 'Dela Gothic One', sans-serif`; } while (g.measureText(s).width > mw && (z -= 6) > 40); return z; };
  T("GYM NUT · " + titleOf(p).toUpperCase(), 80, 140, "700 30px 'Space Mono', monospace"); g.fillRect(80, 168, 120, 8);
  let y = 330; T(String(p.k).toUpperCase(), 80, y, "700 40px 'Space Mono', monospace"); y += 40;
  const goals = p.goals ? goalsOf(goalYr()) : null;
  if (p.big) { const z = fit(p.big, W - 160, 230); y += z; T(p.big, 80, y, `400 ${z}px 'Dela Gothic One', sans-serif`); y += 30; }
  if (p.u) { y += 50; T(p.u, 80, y, "600 48px Inter, sans-serif"); y += 20; }
  y += 70; if (!p.q && p.l) y = wrap(p.l, 80, y, W - 160, 62, "600 46px Inter, sans-serif");
  if (p.q) { y = wrap(p.l, 80, y, W - 160, 62, "600 46px Inter, sans-serif") + 20; const an = cur.ans[p.id]; y = wrap(an ? p.q.a : "Answer in the Gym Nut app.", 80, y, W - 160, 58, "500 42px Inter, sans-serif"); }
  const rowsL = goals ? goals.map((x, i) => [`${i + 1}. ${gLabel(x)}`, ""]) : p.list || [];
  y += 40; for (const [a, b] of rowsL.slice(0, 6)) { if (y > H - 260) break; g.globalAlpha = .25; g.fillRect(80, y - 8, W - 160, 3); g.globalAlpha = 1; y += 64;
    y = wrap(a, 80, y, W - 160, 52, "700 44px Inter, sans-serif") - 52; const long = b && (b.length > 24 || end + g.measureText(b).width > W - 200); if (b && !long) T(b, W - 80, y, "500 44px Inter, sans-serif", ink, "right"); if (long) { y = wrap(b, 80, y + 58, W - 160, 52, "500 38px Inter, sans-serif") - 40; } y += 24; }
  if (p.bars) { const m = Math.max(1, ...p.bars), bw = (W - 160) / 12, base = Math.min(H - 300, y + 560); p.bars.forEach((v, i) => { const h = v / m * 460; g.fillRect(80 + i * bw + 8, base - h, bw - 16, h); T(p.bl[i], 80 + i * bw + bw / 2, base + 50, "700 32px 'Space Mono', monospace", ink, "center"); if (v) T(String(v), 80 + i * bw + bw / 2, base - h - 16, "700 30px 'Space Mono', monospace", ink, "center"); }); }
  T("Made with Gym Nut from my training log.", 80, H - 110, "500 34px Inter, sans-serif");
  const blob = await new Promise(r => c.toBlob(r, "image/png")), file = new File([blob], "gym-nut-" + p.id + ".png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const el = $("rcap"); if (!el) return; let im = el.querySelector(".rc-img"); if (!im) { im = document.createElement("div"); im.className = "rc-img"; el.append(im); }
  im.innerHTML = `<div><img alt="Share picture of this page" src="${c.toDataURL("image/png")}"><p>Press and hold the picture, or right-click it, to save or share it.</p><button type="button" class="rc-chip" data-rcimgx>Close the picture</button></div>`;
  im.querySelector("[data-rcimgx]").onclick = () => im.remove(); im.querySelector("[data-rcimgx]").focus();
}

/* ===== entry on Progress: a card from 1 Dec to 15 Jan at the top, a thin strip at the bottom the rest of the year ===== */
function entry(pos) {
  const Y = yrOf(), sea = inSeason(), gs = CV() ? [] : goalsOf(Y);   // in coach view the Log is the lifter's and the goals are the coach's
  if (pos === 0 && !sea) return ""; if (pos === 1 && sea) return "";
  const t = today0(), mo = new Date(t.getFullYear(), t.getMonth() - (t.getDate() <= 7 ? 1 : 0), 1);
  const btns = `<button type="button" class="${sea ? "btn" : "rc-chip"}" data-recap="year">Year in Iron ${Y}</button><button type="button" class="${sea ? "btn alt" : "rc-chip"}" data-recap="five">Best five of ${MON[mo.getMonth()]}</button><button type="button" class="${sea ? "btn alt" : "rc-chip"}" data-recap="goals">${goalYr()} goals</button>`;
  const st = sea || gs.length ? stats(new Date(Y, 0, 1), new Date(Y + 1, 0, 1), 1) : null;
  let gl = ""; if (gs.length) { const d = gs.filter(g => gProg(g, Y, st).done).length; gl = `<p class="sub">${Y} goals: ${d} of ${gs.length} done.</p>`; }
  css();
  if (sea) return `<section class="card rc-entry"><h2>Your ${Y} in iron</h2><p class="sub">${st.n ? `${plural(st.n, "session")} and ${n0(st.ton)} kg logged in ${Y}. The story has your totals, best lifts, training type and a short quiz.` : `Log a session and your ${Y} recap starts to fill in.`}</p>${gl}<div class="rc-row">${btns}</div></section>`;
  return `<section class="card rc-entry slim"><h2>Recaps</h2>${gl}<div class="rc-row">${btns}</div></section>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-recap]"); if (b) open(b.dataset.recap, b); });

function css() {
  if ($("rc-css")) return; const s = document.createElement("style"); s.id = "rc-css";
  s.textContent = `html.rc-open{overflow:hidden}
.rc{position:fixed;inset:0;z-index:40;background:var(--bg);display:flex;align-items:stretch;justify-content:center}
.rc-frame{position:relative;display:flex;flex-direction:column;width:100%;max-width:520px;height:100%;padding:calc(env(safe-area-inset-top) + 10px) 0 calc(env(safe-area-inset-bottom) + 10px)}
@media (min-width:700px){.rc{background:color-mix(in srgb,var(--bg) 70%,#000);align-items:center}.rc-frame{height:min(100%,900px);max-width:min(506px,calc((100vh - 40px) * .5625 + 60px));background:var(--bg);border:2px solid var(--line);border-radius:14px;overflow:hidden;box-shadow:6px 6px 0 var(--shadow)}}
.rc-seg{display:flex;gap:4px;padding:0 14px}.rc-seg i{flex:1;height:4px;border-radius:2px;background:var(--rule)}.rc-seg i.done,.rc-seg i.on{background:var(--ink)}
.rc-top{display:flex;align-items:center;gap:8px;padding:8px 14px}.rc-top b{flex:1;min-width:0;font:700 13px/1.25 'Space Mono',monospace;text-transform:uppercase;overflow-wrap:anywhere}.rc-pos{font-size:13px;color:var(--mut);white-space:nowrap}
.rc-ib{width:44px;height:44px;flex:none;border:2px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-size:18px;display:grid;place-items:center;padding:0}.rc-ib svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.rc-stage{flex:1;min-height:0;overflow-y:auto;padding:0 14px;display:flex}
.rc-pg{flex:1;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:22px 20px;border-radius:12px;background:var(--pb,var(--card));color:var(--pi,var(--ink));border:2px solid var(--line);min-height:100%;height:max-content;box-sizing:border-box}
.rc-k{font:700 14px 'Space Mono',monospace;text-transform:uppercase;letter-spacing:.04em;margin:0}
.rc-big{font:400 clamp(44px,15vw,84px)/1 'Dela Gothic One',sans-serif;margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.rc-big.long{font-size:clamp(30px,9vw,48px);line-height:1.1}
.rc-u{font-weight:600;font-size:18px;margin:0}.rc-l{font-size:18px;line-height:1.4;margin:0}.rc-qh{font-size:24px;line-height:1.2;margin:4px 0}
.rc-list{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-direction:column}.rc-list li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;padding:9px 0;border-top:1px solid color-mix(in srgb,currentColor 25%,transparent)}
.rc-list li[style]{border-left:6px solid var(--rc);padding-left:10px}.rc-list b{font-weight:700}.rc-list span{opacity:.9}
.rc-bars{display:grid;grid-template-columns:repeat(12,1fr);gap:4px;align-items:end;height:200px;margin-top:8px}.rc-bars span{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:3px;min-width:0}
.rc-bars i{display:block;width:100%;height:calc(var(--h) * 150px);min-height:2px;background:currentColor;border-radius:3px 3px 0 0;transform-origin:bottom;animation:rc-grow .6s var(--d) cubic-bezier(.22,1,.36,1) both}.rc-bars b{font-size:11px}.rc-bars em{font:700 12px 'Space Mono',monospace;font-style:normal}
.rc-ax{display:flex;flex-direction:column;gap:12px;margin-top:6px}.rc-ax p{display:flex;justify-content:space-between;margin:0;font-size:14px}.rc-ax p b{opacity:.6;font-weight:600}.rc-ax p b.on{opacity:1;font-weight:800;text-decoration:underline;text-underline-offset:3px}
.rc-ax i{display:block;height:8px;border-radius:4px;background:color-mix(in srgb,currentColor 25%,transparent);position:relative;margin:4px 0}.rc-ax i::after{content:"";position:absolute;top:-4px;left:calc(var(--p) * 100% - 8px);width:16px;height:16px;border-radius:50%;background:currentColor}.rc-ax small{font-size:13px;line-height:1.35;display:block}
.rc-q{display:flex;flex-direction:column;gap:8px}.rc-opt{min-height:48px;border:2px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-size:17px;font-weight:600;text-align:left;padding:10px 14px}
.rc-opt.ok{outline:3px solid var(--ink);outline-offset:1px;font-weight:800}.rc-opt.no{opacity:.6;text-decoration:line-through}.rc-ans{font-size:17px;line-height:1.4;margin:6px 0 0;min-height:24px}
.rc-lnk{margin:8px 0}
.rc-nav{display:flex;justify-content:space-between;gap:10px;padding:10px 14px 0}.rc-row{display:flex;flex-wrap:wrap;gap:8px}
.rc-chip{min-height:44px;padding:0 14px;border:2px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font-weight:700;font-size:15px}.rc-chip[disabled]{opacity:.4}
.rc-entry .rc-row{margin-top:10px}.rc-entry .btn{flex:1 1 auto}.rc-entry.slim h2{font-size:17px}
.rc-goals{display:flex;flex-direction:column;gap:10px;margin-top:6px}.rc-g{border:2px solid var(--line);border-radius:8px;padding:8px 10px 10px;margin:0;background:var(--card);color:var(--ink);display:flex;flex-direction:column;gap:8px;min-width:0}
.rc-g legend{font-weight:800;padding:0 4px}.rc-g select,.rc-g input{width:100%;min-height:44px;box-sizing:border-box;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--ink);font-size:16px;padding:0 10px}
.rc-f{display:flex;flex-direction:column;gap:3px;font-size:13px;font-weight:600;min-width:0}.rc-2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rc-gp{margin:0;font-size:14px}.rc-gp i{display:block;height:6px;border-radius:3px;margin-bottom:6px;background:linear-gradient(90deg,var(--ink) calc(var(--p) * 100%),var(--rule) 0)}.rc-gp.ok{font-weight:700}.rc-err{margin:0;font-weight:700;min-height:1em}
.rc-img{position:absolute;inset:0;z-index:2;background:color-mix(in srgb,var(--bg) 92%,transparent);display:grid;place-items:center;padding:16px;overflow:auto}.rc-img div{display:flex;flex-direction:column;gap:10px;align-items:center;max-width:360px}.rc-img img{width:100%;border:2px solid var(--line);border-radius:8px}.rc-img p{text-align:center;margin:0}
.rc-stage.in-r .rc-pg>*{animation:rc-in .45s cubic-bezier(.22,1,.36,1) both}.rc-stage.in-l .rc-pg>*{animation:rc-in .45s cubic-bezier(.22,1,.36,1) both}.rc-stage .rc-pg>*:nth-child(2){animation-delay:.06s}.rc-stage .rc-pg>*:nth-child(3){animation-delay:.12s}.rc-stage .rc-pg>*:nth-child(n+4){animation-delay:.18s}
@keyframes rc-in{from{opacity:0;transform:translateY(14px)}}@keyframes rc-grow{from{transform:scaleY(0)}}
.rc-rm *,.rc-rm *::after{animation:none!important;transition:none!important}@media (prefers-reduced-motion:reduce){.rc *,.rc *::after{animation:none!important;transition:none!important}}`;
  document.head.append(s);
}
return { entry, open, close, show: i => { if (cur) { cur.i = Math.max(0, Math.min(cur.P.length - 1, i)); draw(1); } }, stats, persona, jumps, quiz, bestFive, yearPages, gProg, goalsOf, inSeason, yrOf, get cur() { return cur; } };
};
