/* Coach faults found by the 52-week run (tools/test/year/, 22 Dec 2026). Each check is one week of one made-up lifter
   where the coach said something an expert coach would not.
   Y1 deload week: the Train card and the review treat the plan's own deload week as the deload (was: always week 9, so a
      12-week block got "Deload" in week 9 with full sets, and the real last week of 8 and 12 week blocks got none)
      (Periodisation Models PZ8; Recovery 23.1).
   Y2 "Stalled": only after 3 weeks with no gain, never in a deload week (was: after any 3 sessions, so a lifter who
      trains a lift 3 times a week and did what "Hold" said was told to swap it after 5 days) (Hypertrophy 2.4: keep an
      anchor lift 4 to 8 weeks).
   Y3 "Back after a gap" counts every lift that trains the muscle directly (was: only lifts whose first-listed muscle
      matched, so a row that also trains the rear delts did not count as back work) (Recovery 22.6, rule R12).
   Y4 the gap is still known in the first week of a new block (was: forgotten, because only this block's rows were read). */
const { open, check } = require("../lib.js");
const { fakeSheet } = require("../year/sheet.js"), { FRIEND } = require("../year/run.js");
const fill = (v, load, sets, at) => { while (v.length < 48) v.push(""); v[7] = String(load); sets.forEach(([r, q], k) => { v[8 + 2 * k] = String(r); v[9 + 2 * k] = String(q); v[29 + k] = String(load); }); if (at) v[47] = at; };
const day = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const START = "2026-12-14";   // week 1 of the seed block (a Monday)
/* a builder block of n weeks on a friend's own sheet, written by the app itself. swap: [muscle, lift] = this lift takes the place of the first day's second lift for that muscle */
async function block(weeks, now, swap) {
  const h = await open({ now: now || START + "T09:00:00", token: true, settings: Object.assign({}, FRIEND, { wdays: [0, 2, 4], days: 3, exp: "1to3", goals: ["muscle"] }), hash: "#plan/build" });
  await fakeSheet(h); await h.ev(`loadAll()`); await h.page.waitForTimeout(500);   // the first load brings the Library credits up to date, as on a phone
  await h.ev(`(async () => { const o = Object.assign(pbDefaults(), { days: 3, exp: "int", mins: 60, weeks: ${weeks} }); const p = pbBuild(o), sw = ${JSON.stringify(swap || null)}; if (sw) p.weeks.forEach(w => w.sessions[0].ex.forEach(x => { if (x.group === sw[0] && x.name !== w.sessions[0].ex.find(y => y.group === sw[0]).name) x.name = sw[1]; })); await writePlan(p); render(); })()`);
  return h;
}
(async () => {
  // ---- Y1 ----
  for (const n of [8, 9, 12]) {   // 6 weeks: no deload week since Rulebook P6 (no-deload-566.js)
    const h = await block(n);
    const r = await h.ev(`(() => { const sets = w => rows.filter(x => x.week === w).reduce((a, x) => a + x.sets, 0), mw = maxWeek(), dl = [...Array(mw)].map((_, k) => k + 1).filter(w => isDl(w));
      const x = rows.find(y => y.week === mw), p = rows.find(y => y.week === mw - 1 && y.plain === x.plain); x.s; fillRow(p); const c = coach(x);
      function fillRow(y) { y.load = "50"; y.s[0] = { reps: "10", rir: "1", load: "50", split: "", part: "", side: "", v: "" }; }
      return { mw, dl, last: sets(mw), before: sets(mw - 1), why: c.why || "", sug9: (() => { try { return deloadSug(mw - 1); } catch (e) { return String(e); } })() }; })()`);
    check(`Y1 ${n}-week block: only its last week is the deload week`, r.mw === n && r.dl.join() === String(n), r);
    check(`Y1 ${n}-week block: the last week's card gives the deload rule`, /^Deload/.test(r.why), r.why);
    await h.browser.close();
  }
  {   // a plan with the same sets every week has no deload week
    const h = await block(12);
    const r = await h.ev(`(() => { const w11 = rows.filter(x => x.week === 11); rows.filter(x => x.week === 12).forEach((x, k) => { x.sets = x.setsBase = w11[k % w11.length].sets; }); mwC = null; rows = rows.slice(); return [...Array(12)].map((_, k) => k + 1).filter(w => isDl(w)); })()`);
    check("Y1 a plan with no lighter last week has no deload week", r.length === 0, r);
    const r2 = await h.ev(`(() => { settings.deloadW = [5]; return [...Array(12)].map((_, k) => k + 1).filter(w => isDl(w)); })()`);
    check("Y1 a deload week accepted in the review still counts", r2.join() === "5", r2);
    // review: a last week that only has fewer days (same sets per lift) is a short week, not a deload
    const r3 = await h.ev(`(() => { settings.deloadW = []; const d = rows.find(x => x.week === 12).day; rows = rows.filter(x => !(x.week === 12 && x.day === d)); mwC = null;
      const sum = w => rows.reduce((a, x) => a + (x.week === w ? x.sets : 0), 0); return { dl: planDl(), last: sum(12), before: sum(11) }; })()`);
    check("Y1 a last week with fewer days at full sets is not a deload week", r3.dl === 0 && r3.last <= r3.before * 0.75, r3);
    // review: a set edit in place (the Add a set button) must not leave the old answer
    const r4 = await h.ev(`(() => { rows.filter(x => x.week === 12).forEach(x => setPlan(x, 1)); return planDl(); })()`);
    check("Y1 the deload week follows a set edit made in the app", r4 === 12, r4);
    // review: the block badges follow the plan length; an account with no plan must not earn "Block finished"
    const r5 = await h.ev(`(() => { rows = []; mwC = null; dlC = null; return badges().filter(b => /^(Block finished|Deload done)$/.test(b[1])).map(b => [b[1], b[2]]); })()`);
    check("Y1 no plan: the Block finished and Deload done badges are not earned", r5.length === 2 && r5.every(b => b[1] === false), r5);
    await h.browser.close();
  }
  // ---- Y2 ---- the owner's seed block: Pendulum squat on D1 once a week
  const LIFT = "Pendulum squat";
  const stall = async (weeksLogged, nowWeek, o = {}) => {
    const h = await open({ now: day(START, (nowWeek - 1) * 7) + "T18:00:00", token: true, hash: "#train", mut: D => { for (const [w, d] of weeksLogged) { const v = D.log.find(q => q[0] === String(w) && q[1] === d && q[26] === (o.lift || LIFT)); fill(v, 100, [[8, 2], [8, 2]], day(START, (w - 1) * 7 + (d === "D1" ? 0 : 3)) + "T18:00"); } if (o.mut) o.mut(D); } });
    const r = await h.ev(`(() => { const x = rows.find(y => y.week === ${nowWeek} && y.day === ${JSON.stringify(o.day || "D1")} && y.plain === ${JSON.stringify(o.lift || LIFT)}); const c = coach(x); return { why: c.why || "", stalled: !!c.stalled, dl: isDl(x.week) }; })()`);
    await h.browser.close(); return r;
  };
  let a = await stall([[3, "D1"], [4, "D1"], [5, "D1"], [6, "D1"]], 7);
  check("Y2 the same sets for 4 weeks: stalled, and the line says 3 weeks", a.stalled && /Stalled 3 weeks: try a swap or a new rep range/.test(a.why), a);
  {   // the same lift 3 times in one week (a full-body plan), all as the coach said
    const h = await open({ now: day(START, 7) + "T18:00:00", token: true, hash: "#train", mut: D => { const src = D.log.filter(q => q[0] === "1" && q[26] === LIFT)[0];
      ["D1", "D3", "D5"].forEach((d, k) => { let v = D.log.find(q => q[0] === "1" && q[1] === d && q[26] === LIFT); if (!v) { v = D.log.find(q => q[0] === "1" && q[1] === d); v[2] = src[2]; v[26] = LIFT; v[3] = src[3]; v[4] = src[4]; v[5] = src[5]; } fill(v, 100, [[8, 2], [8, 2]], day(START, k * 2) + "T18:00"); }); } });
    const r = await h.ev(`(() => { const x = rows.find(y => y.week === 2 && y.plain === ${JSON.stringify(LIFT)}); const c = coach(x); return { n: sessionsOf(x).length, why: c.why || "", stalled: !!c.stalled }; })()`);
    check("Y2 3 sessions in 5 days at the load the coach gave: not stalled", r.n === 3 && !r.stalled && !/Stalled/.test(r.why), r);
    await h.browser.close();
  }
  a = await stall([[6, "D1"], [7, "D1"], [8, "D1"]], 9);
  check("Y2 no stall line in the deload week", a.dl && !/Stalled/.test(a.why), a);
  // ---- Y3 ---- a row with the elbows wide trains the back directly; its first-listed muscle is the rear delts
  {
    const h = await block(9, day(START, 28 + 4) + "T18:00:00", ["Back", "Chest-supported machine row (elbows wide)"]);   // Friday of week 5
    const r = await h.ev(`(() => { const lib = n => (D.lib || []).find(e => e && e[0] === n), back = k => MGROUP[k] === "Back";
      const direct = rows.filter(x => x.week === 5).filter(x => { const e = lib(x.plain); return e && libCredOf(e).some((c, k) => c >= 1 && back(k)); });
      const lead = direct.filter(x => exInfo(x).group === "Back"), other = direct.filter(x => exInfo(x).group !== "Back");
      const target = lead.find(x => other.some(o => DAYI[o.day] < DAYI[x.day])); if (!target) return { err: "no pair in this plan", lead: lead.map(x => x.day + " " + x.plain), other: other.map(x => x.day + " " + x.plain) };
      const o = other.find(o => DAYI[o.day] < DAYI[target.day]);
      const old = rows.find(y => y.week === 1 && y.plain === target.plain); old.s[0].reps = "10"; old.s[0].rir = "2"; old.load = "40"; old.at = "2026-12-18T18:00";      // 28 days before
      o.s[0].reps = "10"; o.s[0].rir = "2"; o.load = "40"; o.at = "2027-01-13T18:00";                                                                              // 2 days before
      week = 5; day = target.day; gapMemo = null; return { target: target.plain, other: o.plain, otherGroup: exInfo(o).group, gap: gapOf(target) }; })()`);
    check("Y3 the plan has a back lift after a row whose first muscle is not the back", !r.err, r);
    check("Y3 back trained 2 days ago with another row: no 'back after a gap' cut", !r.err && r.gap === 0, r);
    await h.browser.close();
  }
  // ---- Y4 ---- 5 weeks away, then a new block: week 1 still knows the gap
  {
    const NOW = "2027-03-01";   // Monday, week 1 of the new block; the old block (the seed, 9 weeks from 14 Dec) was last trained on 25 Jan
    const h = await open({ now: NOW + "T18:00:00", token: true, hash: "#train", mut: D => {
      const old = JSON.parse(JSON.stringify(D.log)); old.forEach(v => { if (v[0] === "7" && v[26]) fill(v, 60, [[10, 2], [9, 2]], "2027-01-25T18:00"); });
      D.hist = [{ n: 1, start: START, log: old }]; D.targets.forEach(r => { if (r && /^Week 1 start/.test(r[0])) r[1] = NOW; }); } });
    const r = await h.ev(`(() => { week = 1; day = "D1"; render(); const x = dayRows(1, "D1")[0]; return { hist: hrows.length, lift: x.plain, gap: x.gap, sets: x.sets, base: x.setsBase, note: x.modeNote || "" }; })()`);
    check("Y4 first session of a new block, 35 days after the last one: half the sets and the reason", r.hist > 0 && r.gap === 35 && r.sets < r.base && /back after 35 days/.test(r.note), r);
    await h.browser.close();
  }
})();
