/* 160 kg x 0 on the bench, and the week after the coach asked for 160 kg x 2. A failed set (0 reps, or a load where
   even the reps in reserve do not reach the bottom of the range) never leads to the same or a higher load next time.
   At least 5% less: App Feature Evidence 5.6 rule 6 (2+ reps short = 5% less), Recovery 13.7 (5-10% less). */
const { open, check, logSet } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.MK = (n, wk, d, reps, rir, sets, o = {}) => { const s = sets.map(([w, r, q, v]) => ({ reps: String(r), rir: String(q), load: String(w), split: "", part: "", side: "", v: v || "" })); while (s.length < 5) s.push({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" });
      return Object.assign({ added: true, orig: n, r: 900 + wk * 10 + (+d[1]), week: wk, day: d, name: n, plain: n, sets: 3, reps, rir, last: "", load: sets.length ? String(sets[sets.length - 1][0]) : "", s, flag: "", notes: "", vs: "", hard: "", vr: "", ex: "" }, o); };
    window.SIM = o => { rows = o.hist.map((z, i) => MK(o.n, z.wk ?? i + 1, z.d || "D2", z.reps || o.reps, z.rir || o.rir, z.sets, z.o)); const x = MK(o.n, o.wk ?? o.hist.length + 1, o.d || "D2", o.reps, o.rir, []); rows.push(x); biasCache = null; r3Memo = null; gapMemo = null; const c = coach(x); return { load: c.load, reps: c.reps, why: c.why, none: !!c.none, miss: c.miss, step: stepFor(x, 100), wu: c.load != null ? warmup(x, c.load) : null }; }`);
  const sim = o => h.ev(`JSON.stringify(SIM(${JSON.stringify(o)}))`).then(JSON.parse), B = "Barbell Bench Press";
  const heavy = [{ wk: 1, d: "D2", reps: "8-12", rir: "1-2", sets: [[115, 4, 2], [135, 2, 0], [145, 1, 0]] }, { wk: 1, d: "D4", reps: "8-12", rir: "1-2", sets: [[115, 8, 0], [105, 11, 0]] }, { wk: 1, d: "D6", reps: "1-3", rir: "0-1", sets: [[125, 1, 4], [142.5, 1, 1], [160, 0, 0]] }];

  // 1. the reported case
  let r = await sim({ n: B, wk: 2, reps: "1", rir: "0-1", hist: heavy });
  check("160 kg x 0 last week, target 1 rep: the next load is at least 5% lower, near what went up", r.load <= 152 && r.load >= 140 && r.reps === 1, r);
  check("... the reason names the load that did not go up", /160 kg/.test(r.why) && !/too big a step|\+1 rep/.test(r.why), r.why);
  for (const reps of ["1-3", "2", "2-3", "3-5", "8-12"]) { r = await sim({ n: B, wk: 2, reps, rir: "0-1", hist: heavy }); check(`... the same with a target of ${reps} reps`, r.load <= 152 && r.reps >= 1, r); }
  r = await sim({ n: "Barbell Squat", wk: 2, reps: "1-3", rir: "0-1", hist: heavy }); const wu = [...String(r.wu).matchAll(/([\d.]+) × \d/g)].map(m => +m[1]);
  check("... on a squat, every warm-up set is under the new load", wu.length > 1 && r.load <= 152 && wu.every(v => v < r.load * 0.9), r);

  // 2. every way out of coach()
  const zero = [[100, 5, 2], [100, 5, 1], [110, 0, 0]], ok = [[100, 5, 2], [100, 5, 2], [100, 5, 1]];
  const paths = { "only failed sets": [{ sets: [[110, 0, 0], [110, 0, 0]] }], "only failed sets, good session before": [{ sets: [[110, 3, 1]] }, { sets: [[110, 0, 0]] }], "an off day": [{ sets: [[110, 6, 1]] }, { sets: [[110, 6, 1]] }, { sets: [[110, 0, 0]] }],
    "pain flag": [{ sets: zero, o: { flag: "P5" } }], "form flag": [{ sets: zero, o: { flag: "FM" } }], "0 reps with RIR left empty": [{ sets: [[100, 5, 2], [110, 0, ""]] }], "0 reps logged at RIR 4": [{ sets: [[100, 5, 2], [110, 0, 4]] }],
    "a failed Max set": [{ sets: [[100, 5, 2], [110, 0, "", "str"]] }], "one good set, then 0 reps at the same load": [{ sets: [[110, 5, 1], [110, 0, 0]] }], "light sets that look very easy": [{ sets: [[80, 12, 4], [80, 12, 4], [110, 0, 0]] }],
    "2 reps of a 4-6 target, to failure": [{ sets: [[100, 5, 3], [110, 2, 0]] }], "2 reps, off day": [{ sets: [[110, 6, 2]] }, { sets: [[110, 6, 2]] }, { sets: [[110, 2, 0], [110, 2, 0]] }] };
  for (const [k, hist] of Object.entries(paths)) { r = await sim({ n: B, reps: "4-6", rir: "1-2", hist }); check(`${k}: at least 5% under 110 kg`, !r.none && r.load <= 104.5 && r.load >= 70, r); }
  r = await sim({ n: B, reps: "4-6", rir: "3-4", wk: 2, hist: [{ sets: zero }] });
  const dl = JSON.parse(await h.ev(`(() => { const x = rows[rows.length - 1], k = settings.deloadW; settings.deloadW = [2]; const c = coach(x), d = isDlRow(x); settings.deloadW = k; return JSON.stringify({ d, load: c.load }); })()`));
  check("deload week after 0 reps at 110 kg: the load that went up, 100 kg", dl.d && dl.load === 100, dl);
  r = await sim({ n: B, reps: "8-12", rir: "1-2", hist: [{ sets: [[150, 0, "", "str"]] }] });
  const box = await h.ev(`(() => { const x = rows[rows.length - 1]; x.last = "150 kg x 0"; const d = document.createElement("div"); d.innerHTML = card(x, rows.length - 1); return { load: d.querySelector("[data-a=load]").value, reps: d.querySelector("[data-a=reps]").placeholder }; })()`);
  check("only a failed Max set last time: the load box is not filled with that load", box.load === "" && box.reps !== "0", box);
  r = await sim({ n: B, reps: "1-3", rir: "0-1", hist: [{ sets: [[140, 1, 1], [160, 0, 0]] }, { reps: "8-12", sets: [[110, 12, 4], [110, 12, 4]] }] });
  check("0 reps two sessions ago, only light sets since: still under 160 kg", r.load < 160, r);
  r = await sim({ n: B, reps: "1-3", rir: "0-1", hist: [{ sets: [[140, 1, 1], [160, 0, 0]] }, { sets: [[160, 2, 1]] }] });
  check("160 kg went up since: it is not held back", r.load >= 160, r);

  // 3. bodyweight, assisted, no lighter load
  r = await sim({ n: "Weighted pull-up", reps: "4-6", rir: "1-2", hist: [{ sets: [[20, 5, 1], [30, 0, 0]] }] });
  check("weighted pull-up, +30 kg x 0: less added weight, never under 0", r.load < 30 && r.load >= 0, r);
  r = await sim({ n: "Pull-up", reps: "4-6", rir: "1-2", hist: [{ sets: [[0, 0, 0]] }] });
  check("pull-up at bodyweight x 0: 1 rep and an easier version, no extra weight", r.load === 0 && r.reps === 1 && /easier/.test(r.why), r);
  r = await sim({ n: "Assisted pull-up", reps: "6-10", rir: "1-2", hist: [{ sets: [[40, 7, 1], [20, 0, 0]] }] });
  check("assisted pull-up, 20 kg of help x 0: more help next time", r.load > 20, r);

  // 3b. after the miss: good sessions climb, and nothing is cut twice
  const G = (w, q) => ({ sets: [[w, q, 1], [w, q, 1], [w, q, 1]] }), m0 = { sets: [[100, 10, 1], [110, 0, 0]] };
  r = await sim({ n: B, reps: "8-12", rir: "1-2", hist: [m0, G(102.5, 8)] });
  check("a good session after the miss is not cut again", r.load === 102.5 && r.reps >= 8, r);
  r = await sim({ n: B, reps: "8-12", rir: "1-2", hist: [m0, G(102.5, 8), G(102.5, 10), G(102.5, 12)] });
  check("... and the load goes up again after good sessions", r.load > 102.5, r);
  // no load, bodyweight, deload week
  r = await sim({ n: "Crunch", reps: "12-20", rir: "1-2", hist: [{ sets: [[0, 8, 0], [0, 7, 0]] }] });
  check("0 kg and too few reps: no NaN", Number.isFinite(r.reps), r);
  r = await sim({ n: "Pull-up", reps: "6-10", rir: "1-2", hist: [{ sets: [[0, 3, 0], [0, 3, 0]] }] });
  check("pull-up at bodyweight, 3 of 6 reps to failure: the reps do not go up", r.load === 0 && r.reps <= 3, r);
  const dlo = o => h.ev(`(() => { SIM(${JSON.stringify(o)}); const x = rows[rows.length - 1], k = settings.deloadW; settings.deloadW = [${o.hist.length + 1}]; const c = coach(x); settings.deloadW = k; return JSON.stringify([c.load, c.why]); })()`).then(JSON.parse);
  for (const [n, sets, want] of [["Pull-up", [[0, 5, 0]], v => v === 0], ["Pull-up", [[0, 8, 1], [10, 0, 0]], v => v === 0], ["DB Bench Press", [[10, 0, 0]], v => v < 10 && v > 0], [B, [[110, 2, 0]], v => v <= 104.5 && v > 80]]) {
    const d = await dlo({ n, reps: "8-12", rir: "1-2", hist: [{ sets }] }); check(`deload week, ${n} ${sets.map(z => z[0] + " x " + z[1]).join(", ")}: no added load`, want(d[0]), d); }
  r = await h.ev(`JSON.stringify(taPrefill((() => { SIM({ n: "${B}", reps: "8-12", rir: "1-2", hist: [{ sets: [[65, 0, 0]] }] }); rows[0].s[0].split = "5/0/60"; return rows[1]; })(), { load: 50 }))`);
  check("torque arm: the horns add up to the lower load", JSON.parse(r).reduce((a, v) => a + v, 0) === 50, r);

  r = await sim({ n: B, reps: "3-5", rir: "0-1", hist: [{ sets: [[150, 1, 0], [160, 0, 0]] }] });
  check("150 x 1, then 160 x 0: the reason names 160 kg, not 150 kg", /160 kg/.test(r.why) && r.load <= 142.5, r);
  r = await dlo({ n: "DB Bench Press", reps: "8-12", rir: "1-2", hist: [{ sets: [[2.5, 0, 0]] }] });
  check("deload week, 0 reps at the lightest load: an easier version, not 8 reps at that load", /easier/.test(r[1]) || r[0] < 2.5, r);

  // 4. a set that is not a failure changes nothing
  r = await sim({ n: B, reps: "8-12", rir: "1-2", hist: [{ sets: [[100, 10, 2], [100, 9, 1], [100, 7, 1]] }] });
  check("last set 1 rep under the range after good sets: the load stays", r.load === 100, r);
  r = await sim({ n: B, reps: "1", rir: "1", hist: [{ sets: [[120, 1, 4], [150, 1, 0]] }] });
  check("a light first set (120 x 1, RIR 4) does not add a rep at 150 kg", r.load <= 150 && r.reps === 1, r);

  r = await sim({ n: B, reps: "8-12", rir: "1-2", hist: [{ reps: "4-6", sets: [[100, 5, 1], [100, 5, 1], [100, 5, 1]] }] });
  check("5 reps in a 4-6 session, today 8-12: not a failed set", r.load === 95, r);

  // 5. random histories: the last session always holds a failed set
  const bad = JSON.parse(await h.ev(`(() => { let s = 7; const R = n => (s = (s * 48271) % 2147483647) % n, bad = []; let n = 0;
    for (let i = 0; i < 3000; i++) { const w = 20 + 2.5 * R(70), T = [["1", 1], ["1-3", 1], ["3-5", 3], ["5-8", 5], ["8-12", 8], ["12-20", 12]][R(6)], lo = T[1], hist = [];
      for (let k = R(3); k > 0; k--) hist.push({ sets: [[Math.max(20, w - 2.5 * R(8)), 1 + R(15), R(5)], [w, lo + R(5), R(4)]] });
      const last = []; for (let k = R(3); k > 0; k--) last.push([Math.max(5, Math.round(w * (0.5 + R(5) / 10) / 2.5) * 2.5), 1 + R(15), R(5)]); const f = R(3) && lo > 2 ? 1 + R(lo - 2) : 0; last.push([w, f, f ? 0 : R(5)]);
      hist.push({ sets: last, o: { flag: ["", "", "P5", "FM", "NT:heavy"][R(5)] } });
      const o = { n: "${B}", reps: T[0], rir: ["0", "0-1", "1-2", "2", "3"][R(5)], hist }, c = SIM(o); n++;
      if (c.none || !(c.load > 0) || c.load > w * 0.95 + 1e-6 || !(c.reps >= 1)) bad.push({ o, c }); }
    return JSON.stringify({ n, bad: bad.length, first: bad[0] }); })()`));
  check("3,000 random histories that end in a failed set: always 5% less or lower", bad.bad === 0, bad);

  // 6. the rest of the app does not read 0 reps as strength
  await sim({ n: B, reps: "1-3", rir: "0-1", hist: [{ sets: [[150, 1, 0]] }, { sets: [[160, 0, 0]] }] });
  const e = JSON.parse(await h.ev(`(() => { const y = rows[1]; return JSON.stringify({ pr: isPR(y), rec: records().filter(q => q.y === y).length, cap: capOf(y, 1).cap, first: firstSet(y).e, lab: setLabel(y, { reps: "0", rir: "3" }) }); })()`));
  check("160 kg x 0 is no new best, no record, and reads as short", !e.pr && !e.rec && !e.cap && e.first < 155 && e.lab === "short", e);
  await sim({ n: B, reps: "1-3", rir: "0-1", hist: [{ sets: [[160, 0, 0], [150, 3, 0]] }, { sets: [[100, 5, 2]] }] });
  check("100 kg x 5 after 160 x 0 and 150 x 3 is no new best", !(await h.ev(`isPR(rows[1])`)));
  await sim({ n: B, reps: "1-3", rir: "0-1", hist: [{ sets: [[100, 3, 0]] }, { sets: [[120, 0, 0], [110, 5, 0]] }] });
  const nut = await h.ev(`(() => { const y = rows[1]; week = y.week; day = y.day; nutshell(); return (document.querySelector("#nutshell .prs") || {}).textContent || "none"; })()`);
  check("the new best card shows the set that went up, not the 0-rep set", /110 kg × 5/.test(nut), nut);
  const bias = JSON.parse(await h.ev(`(() => { SIM({ n: "${B}", reps: "1-3", rir: "0-1", hist: [{ sets: [[120, 1, 4], [160, 0, 0]] }] }); return JSON.stringify(rirBias()); })()`));
  check("the RIR check does not learn from a set with 0 reps", bias.n === 0, bias);
  await h.browser.close();

  // 7. on the card, the same day: 0 reps on set 1 of 3
  const g = await open({ now: "2026-12-14T09:00:00", hash: "#train", token: true });
  const i = await g.ev(`rows.findIndex(x => x.week === week && x.day === day && x.sets >= 2 && !loggedSets(x) && !isAssist(mk(x)) && !bwLift(x) && !isTA(x))`);
  await logSet(g, i, 0, 0, 0, 100); await g.page.evaluate(() => document.querySelector("[data-a=oddyes]").click());   // "0 reps saves a missed set": yes
  await g.page.waitForTimeout(500);
  const b = await g.ev(`(() => { const x = rows[${i}]; return { reps: x.s[0].reps, bump: x._bump }; })()`);
  check("0 reps on set 1: the card offers at least 5% less for the next set", b.reps === "0" && b.bump && !b.bump.up && b.bump.w <= 95, b);
  await g.ev(`quickLog()`); const q = await g.ev(`JSON.stringify([rows[${i}].s.filter(z => z.reps !== "").length, $("banner").textContent])`);
  check("the +1 set shortcut does not copy a set of 0 reps", JSON.parse(q)[0] === 1 && /0 reps/.test(q), q);
  check("no errors", !h.errs.length && !g.errs.length, [...h.errs, ...g.errs].slice(0, 3)); await g.browser.close();
})();
