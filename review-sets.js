/* ===== Sunday review decisions in a plan whose Log sets are plain numbers (coach audit 22 Dec, Kyle's pick) =====
   The template's Log has a formula in every Sets cell that reads the decisions (Stages tab). A plan from the block builder has
   plain numbers there, so ADD and CUT were saved and changed nothing. For those plans the
   app now works the sets out itself, from the decisions, on every phone alike. Nothing is written to the sheet: Log D stays
   the plan's number (x.setsPlan), so changing a decision back needs no undo.
   ADD  = from the next week on, 2 more sets a week for that muscle: 1 each on 2 of its lifts, on different days when the plan
          allows it, and other lifts at the next ADD. "Everything else": 1 more set for each muscle in it. At most 3 ADD steps
          in a block (the template has 4 levels), never past 5 sets on a lift (the Log holds 5), not past 35 sets a week for a
          muscle (the plan check's limit, Hypertrophy 1.1), and not in a deload week. The lifts are picked in plan order.
          Hypertrophy Encyclopedia Part 6 (add 1-2 sets when the anchor sets hold).
   CUT  = next week only (as in the template), the muscle goes to three quarters of its week's sets, to the nearest whole set.
          Each set comes off the lift that has lost the smallest share so far, never the last set of a lift. Part 6: cut 20-30%.
          Whole sets cannot give 25% when the muscle has few: 1 or 2 sets = no cut, 3 sets = 1 off (33%), 6 sets = 1 off (17%).
   After a holiday pause (plan-tools.js) a template sheet has plain numbers in the weeks that moved: revSets.aw = { b: block start, w: the
   first of those weeks }, and the app works out ADD and CUT for them.
   DELOAD = grpDl above. A week that is over keeps what was done: a decision changed later never makes a finished session
   look unfinished. A sheet that has the formulas is left alone: setsFixed() says which kind this sheet is.
   settings.revSets (synced) = { app: the plan came from the block builder, not from an import; from: the first week whose review
   counts; sid: the sheet that got the plan }, written when a plan is saved. In another sheet the mark does not count. A plan from before this rule has no mark, so its sets stay until the next block. Off in coach view: those settings are the coach's. */
"use strict";
window.GN_RS_V = "1.394.18";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_RS = G => {
const { CV, REPS, ls, settings, api, render, planFor, today0, isDl, loggedSets, rv, rvSlot, reviewGroups, setsFxKey, plDirty, retW, dayRows, esc, nice, vk, tkey, dnum, rirT, num, sLoad, saneRow, painHi, illSess, isDlRow, sc5, assistK, bwLift, bwNow, bwAt, rirOf, setBad, dval, soreCol } = G;
const awFrom = () => { const a = (settings.revSets || {}).aw; return a && setsFxKey().endsWith("|" + a.b) ? +a.w || 0 : 0; };
const rvOn = () => !CV() && (setsFixed() || awFrom() > 0) && !!settings.revSets && settings.revSets.app === true && settings.revSets.sid === settings.sheetId;
function setsFixed() { const c = ls.get("gl.setsfx", null); return !!c && c.k === setsFxKey() && c.fixed === true; }
// which kind of sheet: one small read per session, after a full load (formulas do not show in the normal read). A skipped load
// (sheet unchanged) reads nothing; saving a decision always does a full load, so the answer is there when it is needed.
async function loadSetsMode() {
  const k = setsFxKey(); if (loadSetsMode.seen === k || !G.rows.length) return; let j;
  try { j = await api("GET", "/values:batchGet?ranges=" + encodeURIComponent("Log!D5:D398") + "&valueRenderOption=FORMULA"); } catch (_) { return; }
  const vs = j && j.valueRanges && j.valueRanges[0] && j.valueRanges[0].values; if (!Array.isArray(vs) || !vs.length || k !== setsFxKey()) return;
  loadSetsMode.seen = k; const fixed = !vs.some(v => /^=/.test(String((v || [])[0] ?? ""))), was = ls.get("gl.setsfx", null);
  if (was && was.k === k && was.fixed === fixed) return;
  ls.set("gl.setsfx", { k, fixed }); rvSets(); if (!(document.activeElement && document.activeElement.matches("input,select,textarea"))) render();
}
const rvRaw = x => Math.min(REPS.length, parseInt((G.D.log[x.r - 5] || [])[3]) || 0);   // the plan's own number, as the sheet holds it
// the sets a moved row shows for a plan number: ADD first, then CUT; a week that is over keeps what was done
function rvSetsOf(x, raw) { let v = Math.min(REPS.length, raw + (x.rvAdd || 0)); if (x.rvCut) v = Math.max(1, v - (x.rvOff || 0));
  return x.rvPast ? Math.min(v, Math.max(raw, loggedSets(x))) : v; }
function rvSets() {
  rvSlot.lib = null; const on = !!G.D && rvOn(), from = on ? Math.max(1, +settings.revSets.from || 1) : 1, byW = new Map(), aw = setsFixed() ? 0 : awFrom();
  for (const x of G.rows) { if (x.setsPlan != null) { x.setsBase = x.sets = rvRaw(x); x.setsPlan = null; }
    if (on && x.week > 1 && x.week >= aw && !x.added && rvRaw(x) > 0) (byW.get(x.week) || byW.set(x.week, []).get(x.week)).push(x); }
  if (!on) return;
  const decs = reviewGroups().map(g => g[2]), now = (planFor(today0()) || {}).week || 0;
  for (const [W, rs] of byW) { if (isDl(W) || retW(W)) continue;
    decs.forEach((dec, k) => { const g = rs.filter(x => rvSlot(x) === k); if (!g.length) return;
      let adds = 0; for (let w = from; w < W; w++) if (rv(w, dec) === "ADD") adds++;
      const cut = W - 1 >= from && rv(W - 1, dec) === "CUT"; if (!adds && !cut) return;
      const n = new Map(g.map(x => [x, 0])), tot = list => list.reduce((t, x) => t + Math.min(REPS.length, rvRaw(x) + n.get(x)), 0);
      // one step: the lift with the fewest added sets so far, on a day not used in this step when there is one, in plan order
      const step = (list, take) => { const days = new Set(); for (let i = 0; i < take && tot(list) < 35; i++) { const c = list.filter(x => rvRaw(x) + n.get(x) < REPS.length).sort((a, b) => n.get(a) - n.get(b) || days.has(a.day) - days.has(b.day) || a.r - b.r)[0]; if (!c) return; n.set(c, n.get(c) + 1); days.add(c.day); } };
      for (let a = 0; a < Math.min(3, adds); a++) { if (k < 3) step(g, 2); else [...new Set(g.map(x => rvSlot.lib.get(x.plain)[1]))].forEach(m => step(g.filter(x => rvSlot.lib.get(x.plain)[1] === m), 1)); }
      for (const x of g) { x.rvAdd = n.get(x); x.rvCut = cut; x.rvOff = 0; x.rvPast = false; }
      if (cut) for (let left = tot(g) - Math.round(tot(g) * 0.75); left > 0; left--) {
        const full = x => Math.min(REPS.length, rvRaw(x) + x.rvAdd), c = g.filter(x => full(x) - x.rvOff > 1).sort((a, b) => a.rvOff / full(a) - b.rvOff / full(b) || full(b) - full(a) || b.r - a.r)[0]; if (!c) break; c.rvOff++; }
      for (const x of g) { x.rvPast = W < now; const raw = rvRaw(x), v = rvSetsOf(x, raw); if (v !== raw || x.rvAdd || x.rvCut) { x.setsPlan = raw; x.setsBase = x.sets = v; } } }); }
}
// the plan number that shows b sets: decisions move the sets of this sheet, and the ADD can move to another lift
function fit(x, b) {
  const lg = G.D.log[x.r - 5]; let best = b, d = 99;
  for (let raw = 1; raw <= REPS.length; raw++) { lg[3] = String(raw); x.setsPlan = raw; plDirty(); rvSets(); const e = Math.abs(x.sets - b); if (e < d) { d = e; best = raw; } }
  lg[3] = String(best); x.setsPlan = best; plDirty(); rvSets(); return best;
}
/* ===== Performance for the Today box and the Sunday review (Kyle 26 Dec 2026) =====
   A lift is compared only with itself on the same machine and execution: its first work set (load x (1 + (reps + RIR) / 30)) against
   the median of its last 3 uses in the 56 days before, and it needs 2. Two machines are never compared: the same number is another load.
   A total is the average of the lifts, each held to 10% so that one lift cannot decide it; the lift itself shows its real change.
   A total counts only with 3 compared lifts (both, when the plan has only 2) and half of the lifts trained. Without it the review keeps the sets: no evidence is no reason to add. */
const CAP = 0.1;
function first(y) {   // assisted: less help is more work. Bodyweight lift: the body counts, so +2.5 to +5 kg is not +100%
  const k = y.s.findIndex(q => q.reps !== "" && !q.v); if (k < 0 || setBad(y, y.s[k])) return null;
  y = saneRow(y); const z = y.s[k], r = num(z.reps), K = assistK(y), w = num(sLoad(y, z)) || 0, l = K ? (w > 0 ? K - w : 0) : w + (bwLift(y) ? bwNow() || bwAt() : 0);
  return r > 0 && l > 0 ? l * (1 + (r + (rirOf(z, rirT(y.rirBase ?? y.rir)) || 0)) / 30) : null;
}
const fair = y => loggedSets(y) && !painHi(y) && !illSess(y) && (y.arch ? y.s.some(z => z.reps !== "" && rirOf(z, 0) < 3) : !isDlRow(y));   // an earlier block does not name its deload week: easy sets only = left out
let memo = null;
function change(x) {   // null: nothing to compare this lift with
  if (!memo) { memo = new Map(); queueMicrotask(() => { memo = null; }); }
  if (memo.has(x)) return memo.get(x);
  const e = fair(x) ? first(x) : null, d = dnum(x);
  const p = e ? G.hrows.concat(G.rows).filter(y => y.plain === x.plain && vk(y) === vk(x) && tkey(y) < tkey(x) && d - dnum(y) <= 56 && fair(y)).sort((a, b) => tkey(b) - tkey(a)).map(y => [first(y), dnum(y)]).filter(v => v[0]).slice(0, 3) : [];
  const m = p.map(v => v[0]).sort((a, b) => a - b), out = m.length < 2 ? null : { d: e / (m.length === 3 ? m[1] : (m[0] + m[1]) / 2) - 1, ago: d - p[0][1] };
  memo.set(x, out); return out;
}
function perf(list) {   // one line per lift and machine, also when it was trained twice
  const by = new Map(); for (const x of list) { if (!loggedSets(x)) continue; const k = x.plain + "|" + vk(x), o = by.get(k) || by.set(k, { n: x.plain, m: vk(x), c: [] }).get(k), c = change(x); if (c) o.c.push(c); }
  const lifts = [...by.values()].filter(o => o.c.length).map(o => ({ n: o.n, m: o.m, d: o.c.reduce((a, c) => a + c.d, 0) / o.c.length, ago: o.c[o.c.length - 1].ago })), of = by.size;
  const need = Math.min(3, Math.max(2, new Set(list.filter(x => !x.added).map(x => x.plain)).size));   // a plan with only 2 lifts for a muscle needs both
  return { lifts, of, ok: new Set(lifts.map(l => l.n)).size >= need && lifts.length * 2 >= of, pct: lifts.length ? lifts.reduce((a, l) => a + Math.max(-CAP, Math.min(CAP, l.d)), 0) / lifts.length : null };
}
const inSlot = (w, k) => G.rows.filter(x => x.week === w && rvSlot(x) === k), grp = (w, k) => perf(inSlot(w, k)), day = (w, c) => perf(G.rows.filter(x => x.week === w && x.day === c));
const NOEV = "HOLD (not enough evidence)";
function sug(w, k) {
  if ((num(rv(w, "W")) ?? 0) >= 6) return "CUT";
  if ((sc5(rv(w, "R")) ?? 0) >= 4) return "HOLD";
  const p = grp(w, k); if (!p.ok) return NOEV;
  if (p.pct < -0.02 && k < 3) { const q = grp(w - 1, k); return q.ok && q.pct < -0.02 ? "CUT" : "HOLD"; }
  return p.pct < 0.01 ? "HOLD" : "ADD";
}
const hard = (w, k) => inSlot(w, k).reduce((a, x) => a + (num(x.hard) || 0), 0);
const pc = v => { const n = Math.round(v * 1000) / 10; return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + "%"; };
const cov = p => `${p.lifts.length} of ${p.of} lift${p.of === 1 ? "" : "s"} compared`;
const line = (w, k) => { const p = grp(w, k); return p.of ? (p.ok ? pc(p.pct) + " · " : "") + cov(p) : ""; };
const dayTxt = (w, c) => { const p = /^D/.test(c || "") && day(w, c); return p && p.ok ? pc(p.pct) : "–"; };
const dayCov = (w, c) => { const p = /^D/.test(c || "") && day(w, c); return p && p.of ? cov(p) + (p.ok ? "" : ", not enough") : ""; };
const sets = n => `${Math.round(n * 10) / 10}`;
function why(w, k) {
  const p = grp(w, k), l = p.lifts, a = hard(w, k), b = hard(w - 1, k); if (!p.of && !b) return "";
  return `<div class="sub">Hard sets: ${sets(a)}${w > 1 ? `, last week ${sets(b)}` : ""}.</div>${l.length ? `<details class="cue rvlifts"><summary>See the lifts</summary>${l.map(o => `<div class="sub">${esc(nice(o.n))}${o.m ? " (" + esc(o.m) + ")" : ""}: <b>${pc(o.d)}</b>, last used ${o.ago} day${o.ago === 1 ? "" : "s"} before</div>`).join("")}</details>` : ""}`;
}
function work(w) {   // hard sets stand alone: a new machine or gym never changes them
  const all = v => [0, 1, 2, 3].reduce((a, k) => a + hard(v, k), 0), open = ["D1", "D2", "D3", "D4", "D5", "D6", "D7"].filter(c => dayRows(w, c).length && !dayRows(w, c).some(loggedSets));
  return `<p class="sub" id="rvwork">Hard sets this week: <b>${sets(all(w))}</b>${w > 1 ? `, last week ${sets(all(w - 1))}` : ""}.${open.length ? ` Not done: ${open.join(", ")}.` : ""} Each lift is compared with its last 3 uses on the same machine. A muscle needs 3 compared lifts (2 if the plan has only 2) and half of its lifts, or its sets stay the same.</p>`;
}
/* Weekly suggestion, rule R5 (Recovery Encyclopedia 24.3): HOLD sets for a muscle only when its soreness that week is
   above the person's own baseline AND a lift of that muscle was under par 2 sessions in a row (R4). This replaces
   "weekly soreness average 3 or more = HOLD".
   Baseline = median of that muscle's ratings in the 28 days before the week (6 ratings or more); above = 1 point or more. */
function soreAbove(w, g) {
  const col = soreCol()[g]; if (!col || !G.D) return false;
  const ix = G.D.daily.map((_, i) => i).filter(i => String(dval(i, "C")) === String(w)), wk = ix.map(i => sc5(dval(i, col))).filter(v => v != null); if (!wk.length) return false;
  const base = []; for (let i = Math.max(0, ix[0] - 28); i < ix[0]; i++) { const v = sc5(dval(i, col)); if (v != null) base.push(v); }
  if (base.length < 6) return false;
  base.sort((a, b) => a - b); const med = (base[Math.floor((base.length - 1) / 2)] + base[Math.ceil((base.length - 1) / 2)]) / 2;
  return wk.reduce((a, v) => a + v, 0) / wk.length >= med + 1;
}
return { sug, soreAbove, line, why, work, dayTxt, dayCov, perf: grp, sets: rvSets, of: rvSetsOf, on: rvOn, mode: loadSetsMode, again() { loadSetsMode.seen = null; }, fit };
};
