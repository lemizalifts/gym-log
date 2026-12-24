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
   DELOAD = grpDl above. A week that is over keeps what was done: a decision changed later never makes a finished session
   look unfinished. A sheet that has the formulas is left alone: setsFixed() says which kind this sheet is.
   settings.revSets (synced) = { app: the plan came from the block builder, not from an import; from: the first week whose review
   counts, so a decision saved before this rule existed changes nothing }. Off in coach view: those settings are the coach's. */
"use strict";
window.GN_RS_V = "1.299.1";   // set at deploy by tools/stamp.js; app.js reloads when this is newer than itself
window.GN_RS = G => {
const { CV, REPS, ls, settings, saveSettings, api, render, featOn, planFor, today0, maxWeek, isDl, loggedSets, rv, rvMark, rvSlot, reviewGroups, setsFxKey, plDirty } = G;
const rvOn = () => !CV() && setsFixed() && !!settings.revSets && settings.revSets.app === true;
// a plan from before the mark: only the builder gives week 1 "2" and the last week "3-4" in reserve (an imported plan keeps its own numbers)
function rvMarkOld() {
  if (settings.revSets || CV() || G.PRACTICE || !G.start || (featOn("settingsSync") && G.setTab === undefined)) return;
  const most = (w, v) => { const g = G.rows.filter(x => x.week === w && !x.added); return g.filter(x => String(x.rirBase ?? x.rir).replace("–", "-").trim() === v).length > g.length / 2; }, mw = maxWeek();
  if (mw > 1 && most(1, "2") && most(mw, "3-4")) { rvMark(true); saveSettings(); }
}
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
  rvSlot.lib = null; if (G.D && setsFixed()) rvMarkOld(); const on = !!G.D && rvOn(), from = on ? Math.max(1, +settings.revSets.from || 1) : 1, byW = new Map();
  for (const x of G.rows) { if (x.setsPlan != null) { x.setsBase = x.sets = rvRaw(x); x.setsPlan = null; }
    if (on && x.week > 1 && !x.added && rvRaw(x) > 0) (byW.get(x.week) || byW.set(x.week, []).get(x.week)).push(x); }
  if (!on) return;
  const decs = reviewGroups().map(g => g[2]), now = (planFor(today0()) || {}).week || 0;
  for (const [W, rs] of byW) { if (isDl(W)) continue;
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
return { sets: rvSets, of: rvSetsOf, on: rvOn, markOld: rvMarkOld, mode: loadSetsMode, again() { loadSetsMode.seen = null; }, fit };
};
