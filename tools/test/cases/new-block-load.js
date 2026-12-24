/* Year run J6 (Kyle, morning review MR43, 22 Dec 2026): week 1 of a new block starts a known lift from the last block's
   load. Was: every lift said "find a load" again, although the card printed "Last block: ..." (1,350 cards in 20
   lifter-years). Periodisation Models PZ6: week 1 keeps the planned reps in reserve.
   The start comes from the best of the lift's last 3 sessions in the old block, so the light deload week is not the start. */
const { open, check } = require("../lib.js");
const fill = (v, load, sets, at) => { while (v.length < 48) v.push(""); v[7] = String(load); sets.forEach(([r, q], k) => { v[8 + 2 * k] = String(r); v[9 + 2 * k] = String(q); v[29 + k] = String(load); }); if (at) v[47] = at; };
const START = "2026-12-14", LIFT = "Pendulum squat";   // the seed block: 9 weeks from 14 Dec, week 9 is its deload
const run = async (now, last, code, wk = {}, noStamp) => {
  const h = await open({ now: now + "T18:00:00", token: true, hash: "#train", mut: D => {
    const old = JSON.parse(JSON.stringify(D.log)), at = (w, d) => { const t = new Date(START + "T18:00:00Z"); t.setUTCDate(t.getUTCDate() + (w - 1) * 7 + d); return t.toISOString().slice(0, 16); };
    old.forEach(v => { if (v[1] !== "D1" || !v[26]) return; const w = +v[0];
      if (w === 7 && last >= 7) fill(v, 100, [[9, 2], [8, 2]], at(7, 0)); if (w === 8 && last >= 8) fill(v, 100, [[10, 2], [9, 2]], at(8, 0)); if (w === 9 && last >= 9) fill(v, 100, [[5, 4], [5, 4]], at(9, 0)); if (wk[w]) fill(v, wk[w][0], wk[w][1], at(w, 0)); if (noStamp) v[47] = ""; });
    D.hist = [{ n: 1, start: START, log: old }]; D.targets.forEach(r => { if (r && /^Week 1 start/.test(r[0])) r[1] = now; }); } });
  const r = await h.ev(`(() => { week = 1; day = "D1"; render(); const x = dayRows(1, "D1").find(y => y.plain === ${JSON.stringify(LIFT)}), o = rows.find(y => y.week === 1 && y.day !== "D1" && !hrows.some(z => z.plain === y.plain)); ${code} })()`);
  await h.browser.close(); return r;
};
(async () => {
  // new block starts the Monday after the old one ended (16 Feb 2027): no gap
  let r = await run("2027-02-15", 9, `const c = coach(x), html = card(x, rows.indexOf(x)); return { none: !!c.none, load: c.load, reps: c.reps, why: c.why || "", gap: x.gap, lastLine: /Last block:/.test(html) };`);
  check("J6 week 1 of a new block: a known lift starts from the last block's load", !r.none && r.load === 100, r);
  check("J6 the start is the best of the last 3 sessions (10 reps at RIR 2), not the deload session", r.reps === 10, r);
  check("J6 the card says where the load comes from", /last block/i.test(r.why), r);
  // 5 weeks away first: the gap rule (Recovery 22.6, R12) cuts the prefilled load
  r = await run("2027-03-01", 7, `const c = coach(x), html = card(x, rows.indexOf(x)); return { load: c.load, gap: x.gap, cut: /about 25% today/.test(html), kg75: /\\b75\\b/.test(html) };`);
  check("J6 after 35 days away the prefilled load gets the gap cut", r.load === 100 && r.gap === 35 && r.cut && r.kg75, r);
  // review cases: each must fall back to "no load" or move the load the right way
  const NONE = async (name, pre) => { const q = await run("2027-02-15", 9, `${pre}; const c = coach(x); return { none: !!c.none, load: c.load, why: c.why || "" };`); check(name, q.none === true, q); };
  await NONE("J6 pain 3 or more on the last session of the old block: no prefill", `hrows.filter(y => y.plain === x.plain).sort((a, b) => tkey(b) - tkey(a))[0].flag = "P6"`);
  await NONE("J6 the lift was last done in an older block, not the last one: no prefill", `hrows.forEach(y => { y.arch = y.plain === x.plain ? 1 : 2; })`);
  await NONE("J6 a start load from the person's plan file wins", `settings.startW = { [x.plain]: 80 }`);
  await NONE("J6 week 1 is a deload week: no prefill", `settings.deloadW = [1]`);
  await NONE("J6 the load is over the machine's top setting: no prefill", `settings.mtop = { [mk(x)]: 80 }`);
  r = await run("2027-02-15", 9, `x.reps = "3-5"; const c = coach(x); return { load: c.load, reps: c.reps, why: c.why || "" };`);
  check("J6 a lower rep range in the new block: a heavier start, and the card says so", r.load > 100 && r.reps <= 5 && /heavier load for this rep range/.test(r.why), r);
  r = await run("2027-02-15", 9, `const html = card(x, rows.indexOf(x)); return { noPrev: /No previous session yet/.test(html), start: /Start from your last block/.test(html) };`);
  check("J6 the card does not say 'No previous session yet' above a prefilled load", r.start && !r.noPrev, r);
  // the two coach rules of a normal week hold for the start load too (failed set, PR 485; load jump limit)
  const LOAD = `const c = coach(x); return { none: !!c.none, load: c.load, reps: c.reps, why: c.why || "" };`;
  r = await run("2027-02-15", 9, LOAD, { 8: [100, [[10, 2], [0, 0]]] });
  check("J6 a failed set (0 reps) at 100 kg in the old block: the start is at least 5% lower", !r.none && r.load <= 95 && /failed set/.test(r.why), r);
  r = await run("2027-02-15", 9, LOAD, { 8: [70, [[10, 2], [10, 2]]] });
  check("J6 a load cut on purpose (100 to 70 kg) in the old block is the start (one step up at most), not the old 100 kg", r.load >= 70 && r.load <= 77, r);
  r = await run("2027-02-15", 9, LOAD, { 7: [105, [[10, 2], [10, 2]]], 8: [95, [[8, 2], [8, 2]]] });
  check("J6 the start is at most 10% or one step over the last session's load (95 kg)", r.load > 0 && r.load <= 104.5, r);
  // verifier, 22 Dec: typed-wrong loads, a free week after the deload, a block stopped early, a block with no time stamps
  r = await run("2027-02-15", 9, LOAD, { 6: [100, [[9, 2], [8, 2]]], 8: [1000, [[10, 2], [9, 2]]] });
  check("J6 a load typed 1000 for 100 in the last heavy session is not the start", r.none || r.load <= 105, r);
  r = await run("2027-02-15", 9, LOAD, { 6: [60, [[9, 2], [9, 2]]], 7: [60, [[9, 2], [9, 2]]], 8: [160, [[10, 2], [10, 2]]], 9: [50, [[5, 4], [5, 4]]] });
  check("J6 a load typed 160 for 60 is not the start", r.none || r.load <= 65, r);
  r = await run("2027-02-22", 9, LOAD, { 9: [80, [[6, 4], [6, 4]]] });
  check("J6 one free week after the old block: the 80 kg deload is still not the start", r.load >= 90 && r.load <= 100, r);
  r = await run("2027-01-18", 5, LOAD, { 3: [100, [[9, 2], [9, 2]]], 4: [100, [[9, 2], [9, 2]]], 5: [70, [[9, 2], [9, 2]]] });
  check("J6 a block stopped in week 5 with the load cut to 70 kg on purpose: the start is near 70, not 100", r.load >= 70 && r.load <= 77, r);
  r = await run("2028-02-14", 9, `const html = card(x, rows.indexOf(x)); return { gap: x.gap, cut: /half of your last/.test(html) };`, {}, true);
  check("J6 an old block with no time stamps, a year back: the gap cut still applies", r.gap >= 28 && r.cut, r);
  // a lift with no session in the last block still asks for a load
  r = await run("2027-02-15", 9, `return o ? { lift: o.plain, none: !!coach(o).none } : null;`);
  check("J6 a lift that is new in this block still has no load", !!r && r.none === true, r);
})();
