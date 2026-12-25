/* Kyle 25 Dec: one step is at most 2 reps more than last time's first set at the same weight, or a heavier weight of about the same size.
   Push asked for 13 after 7 on a flat lift. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = (o) => {
    Object.assign(settings, { dob: "", age: 30, exp: "3plus", mtop: o.top ? { [o.n]: o.top } : {} });
    const mk = (r, week, s, load) => ({ added: false, orig: o.n, r, week, day: "D1", name: o.n, plain: o.n, sets: 3, reps: o.rg, rir: String(o.t), last: "", load: String(load), flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", at: "", lpd: "",
      s: Array.from({ length: 5 }, (_, k) => ({ reps: s[k] ? String(s[k][0]) : "", rir: s[k] ? String(s[k][1]) : "", load: s[k] ? String(load) : "", split: "", part: "", side: "", v: "" })) });
    const x = mk(1001, 2, [], ""); rows = [mk(1000, 1, o.s, o.w), x]; biasCache = null; gapMemo = null;
    const c = coach(x); return { load: c.load, reps: c.reps, why: c.why, asks: c.asks }; }`);
  const sim = o => h.ev(`JSON.stringify(SIM(${JSON.stringify({ n: "Pendulum squat", rg: "8-12", t: 0, w: 160, ...o })}))`).then(JSON.parse);
  let r = await sim({ s: [[8, 3], [8, 1], [10, 0]] }); check("8 reps, 3 left: 10, not 12", r.load === 160 && r.reps === 10 && r.asks === 12, r);
  check("the reason names the real step", /^↑ \+2 reps/.test(r.why), r);
  r = await sim({ s: [[8, 3], [8, 1], [10, 0]], t: 1 }); check("the same for Standard, so Push never asks for less than Standard", r.load === 160 && r.reps === 10, r);
  r = await sim({ s: [[9, 1], [8, 1], [7, 1]] }); check("a target under the limit does not change", r.load === 160 && r.reps === 10 && !r.asks, r);
  r = await sim({ s: [[7, 4], [7, 4], [7, 4]], rg: "10-15", t: 0, w: 100 }); check("the low end of the range wins over the limit", r.load === 100 && r.reps === 10, r);
  r = await sim({ n: "Belt squat", s: [[11, 1], [11, 0], [11, 0]], w: 20 }); check("under the top of the range: the top, not past it", r.load !== 20 || r.reps <= 12, r);
  r = await sim({ s: [[12, 5], [12, 5], [12, 5]] }); check("much too light: the weight still goes up", r.load > 160, r);
  r = await sim({ s: [[8, 5], [8, 5], [8, 5]], top: 160 }); check("heaviest machine setting: also at most 2 more", r.load === 160 && r.reps <= 10, r);
  r = await sim({ s: [[12, 4], [12, 4], [12, 4]], rg: "8-12", w: 100 }); check("more weight: the reps go down so that the step stays about 2 reps", r.load === 115 && r.reps === 8 && r.asks === 12, r);
  r = await sim({ s: [[12, 2], [12, 0], [8, 0]], w: 200 }); check("a small weight step keeps its reps", r.load > 200 && r.reps >= 11, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ n: "Pendulum squat", rg: "8-12", t: 0, w: 160, s: [[8, 3], [8, 1], [10, 0]] }); const x = rows[1];
    const go = (reps, rir) => { Object.assign(x.s[0], { reps, rir, load: "160" }); liveCalibrate(x, 0); return x._bump; }; return { asked: go("10", "2"), more: go("12", "3") }; })())`));
  check("10 as asked with 2 left: no message to add weight; 12 with 3 left: the message comes", !r.asked && r.more && r.more.up, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { const bad = []; let n = 0;
    for (const w of [20, 60, 100, 160]) for (const rg of ["6-10", "8-12", "10-15"]) for (const t of [0, 1, 2]) for (let a = 5; a <= 15; a++) for (const q of [0, 2, 4]) {
      const c = SIM({ n: "Pendulum squat", w, rg, t, s: [[a, q], [a, q], [a, q]] }), x = rows[1]; if (c.load == null || !c.reps) continue; const to = setReps(x, coach(x));
      for (const k of [0, 1]) { x.s.forEach((z, i) => Object.assign(z, i <= k ? { reps: String(to[i]), rir: String(t), load: String(c.load) } : { reps: "", rir: "", load: "" })); n++; liveCalibrate(x, k); if (x._bump) bad.push([w, rg, t, a, q, "set " + (k + 1), c.load, to.join("/"), x._bump.msg].join(" ")); } }
    return { n, bad: bad.length, ex: bad.slice(0, 3) }; })())`));
  check("sets 1 and 2 done exactly as asked: no message to change the weight", r.n > 1000 && !r.bad, r);
  r = await sim({ n: "Pull-up", w: 0, rg: "5-8", t: 3, s: [[7, 0], [6, 0], [5, 1]] }); check("bodyweight: the slower growth does not take the target under the range", r.reps === 5, r);
  r = await sim({ s: [[7, 0], [10, 0], [11, 0]], w: 80, t: 1 }); check("a low first set: the middle set counts, so 7, 10, 11 gives 12, not 9", r.reps === 12, r);
  r = await sim({ n: "Pull-up", w: 0, s: [[15, 3], [18, 1], [18, 1]] }); check("past the top: the text counts from the same set as the limit", r.reps === 20 && /^↑ \+2 reps/.test(r.why), r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { const c = SIM({ n: "Pendulum squat", rg: "5-8", t: 0, w: 2.5, s: [[12, 2], [12, 2], [12, 2]] }), x = rows[1]; Object.assign(x.s[0], { reps: String(c.reps), rir: "2", load: "2.5" }); liveCalibrate(x, 0); return { ...c, bump: x._bump }; })())`));
  check("a target past the top, done with 2 left: no message to add weight", r.load === 2.5 && r.reps === 14 && !r.bump, r);
  r = JSON.parse(await h.ev(`JSON.stringify([["Weighted plank", "30-60", 57, 20], ["Farmer's walk", "20-40", 38, 30], ["Standing calf raise", "30-40", 38, 40]].map(([n, rg, a, w]) => { const c = SIM({ n, rg, t: 1, w, s: [[a, 1], [a, 1], [a, 1]] }), x = rows[1]; Object.assign(x.s[0], { reps: String(c.reps), rir: "3", load: String(c.load) }); liveCalibrate(x, 0); return { n, load: c.load, reps: c.reps, asks: c.asks, bump: x._bump }; }))`));
  check("ranges with a top over 30 (holds in seconds, high reps): done as asked with 3 left gives no message", r.every(y => y.reps > 30 && !y.bump), r);
  // no session gets more than 2 extra reps at the same weight, and no target falls under the range (bodyweight alone can: no lighter weight)
  r = JSON.parse(await h.ev(`JSON.stringify((() => { let n = 0, same = 0; const bad = [], stuck = [];
    for (const nm of ["Pendulum squat", "DB bench press", "Pull-up"]) for (const w of nm === "Pull-up" ? [0, 10] : [7.5, 20, 60, 160]) for (const rg of ["6-10", "8-12", "12-20"]) for (const t of [0, 1, 2]) for (let a = 4; a <= 24; a += 1) for (const q of [0, 1, 2, 3, 4]) {
      const c = SIM({ n: nm, w, rg, t, s: [[a, q], [a - 1, q], [a - 1, q]] }), lo = +rg.split("-")[0], hi = +rg.split("-")[1]; n++;
      if (nm !== "Pull-up" && c.load > w && c.reps > lo && (30 + c.reps) * c.load / w - 30 - a > (30 + a) / 30 + 2) bad.push(["up", nm, w, rg, t, a, q, c.load, c.reps].join(" "));
      if (c.load !== w) continue; same++;
      if ((w && c.reps < lo) || c.reps > Math.max(lo, a + 2) || (a < hi && c.reps > hi)) bad.push([nm, w, rg, t, a, q, c.reps].join(" "));
      if (a >= hi && a < 30 && q > t && c.reps <= a && !/Hold ·|off day/.test(c.why)) stuck.push([nm, w, rg, t, a, q, c.reps, c.why].join(" ")); }
    return { n, same, bad: bad.slice(0, 5), stuck: stuck.slice(0, 5) }; })())`));
  check("2,000+ sessions: never more than 2 extra reps, never past the top too early", r.n > 2000 && r.same > 300 && !r.bad.length, r);
  check("at the top of the range with reps left, the target still goes up", !r.stuck.length, r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
