/* Kyle, 31 Dec: "I keep going easy in the gym just to hit my target, and then the number just keeps getting adjusted downward".
   A plan of 0-1 reps in reserve is met with 0 and with 1. Who does the target with the low end each time never gets a lower one. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2027-01-08T09:00:00", hash: "#today" });
  await h.ev(`settings.exp = "3plus"; settings.dob = ""; settings.age = 30; settings.hold = ""; settings.ill = null; window.S0 = start;
    window.ASK = (o, hist) => { const E = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }, P = o.n || "Machine curl", w = hist.length + 1, plan = k => [].concat(o.plan)[k % [].concat(o.plan).length]; start = new Date(+S0 - (w - 4) * 6048e5);
      const row = (week, sets) => ({ added: true, orig: P, r: 900 + week, week, day: "D2", name: P, plain: P, sets: 3, reps: [].concat(o.rg)[(week - 1) % [].concat(o.rg).length], rir: plan(week - 1), last: "", load: sets.length ? String(sets[0][0]) : "", flag: (o.flags || [])[week - 1] || "", notes: "", vs: "", hard: "", vr: "", ex: "", lpd: "", at: sets.length ? isoDay(new Date(+start + ((week - 1) * 7 + dayOff("D2", week)) * 864e5 + 432e5)) + "T17:30" : "", s: Array.from({ length: 5 }, (_, k) => ({ ...E, ...(sets[k] ? { load: String(sets[k][0]), reps: String(sets[k][1]), rir: String(sets[k][2]) } : {}) })) });
      for (const n of [P, "Other lift"]) if (!D.lib.some(v => v && v[0] === n)) { const v = [n]; libCredSet(v, MUSC.map((_, k) => k === 2 ? 1 : 0)); D.lib.push(v); }
      // o.place = hard sets for the same muscle before this lift, week by week
      const other = week => { const n = o.place ? o.place[(week - 1) % o.place.length] : 0, y = row(week, Array.from({ length: n }, () => [15, 10, 0])); return n ? [{ ...y, r: 800 + week, orig: "Other lift", name: "Other lift", plain: "Other lift", reps: "10-15", rir: "0", at: y.at.replace("17:30", "17:10") }] : []; };
      rows = hist.flatMap((s, k) => [...other(k + 1), row(k + 1, s)]).concat(other(w)); const x = row(w, []); x.rirBase = x.rir; settings.strict = o.strict || "std"; x.rir = o.card || shiftRir(x.rir, STRICT[settings.strict][1]); rows.push(x);
      biasCache = r3Memo = gapMemo = null; const c = coach(x), out = { load: c.load, reps: c.reps, s: setReps(x, c), low: +x.rir.match(/\\d+/)[0], why: c.why }; start = S0; return out; };
    // 11 sessions, each target done exactly, with the low end of the plan's reps in reserve
    window.MEET = o => { const low = o.card ? +o.card[0] : Math.max(0, +[].concat(o.plan)[0].match(/\\d+/)[0] + STRICT[o.strict || "std"][1]), hist = [[0, 1, 2].map(k => [o.w, o.r - k, low])], out = []; for (let k = 0; k < 11; k++) { const a = ASK(o, hist); out.push(a.load + "x" + a.reps); hist.push(a.s.slice(0, 3).map(r => [a.load, r, a.low])); } return out; };`);
  const meet = o => h.ev(`JSON.stringify(MEET(${JSON.stringify(o)}))`).then(JSON.parse), ask = (o, hist) => h.ev(`JSON.stringify(ASK(${JSON.stringify(o)}, ${JSON.stringify(hist)}))`).then(JSON.parse);
  for (const o of [{ plan: "0-1" }, { plan: "1-2" }, { plan: "2-4" }, { plan: "0-1", strict: "careful" }, { plan: "1-2", strict: "push" }, { plan: ["1-2", "0-1"] }, { plan: ["1-2", "0-1"], strict: "push" }, { plan: "0-1", strict: "push", n: "Barbell Bench Press", card: "0-1" }, { plan: "0-1", r: 8 }, { plan: "0-1", rg: "12-20", w: 40, r: 13 }]) {
    const p = { rg: "8-12", w: 80, r: 10, ...o }, r = await meet(p); check(`${JSON.stringify(o)}, the low end logged, each target met 11 times: never under the first session`, r.every(v => { const [w, n] = v.split("x").map(Number); return w > p.w || (w === p.w && n >= p.r); }), r); }

  const S = (r, q, w = 80) => [0, 1, 2].map(k => [w, r - k, q]), o = { rg: "8-12", plan: "0-1" };
  for (const plan of ["0-1", "1"]) { const r = await h.ev(`JSON.stringify(MEET({ plan: "${plan}", rg: ["4-6", "8-12"], w: 80, r: 4 }))`).then(JSON.parse), e = v => { const [w, n] = v.split("x").map(Number); return w * (30 + n); }; check(`${plan}, a heavy and a light day in turn: neither goes down`, e(r[10]) >= e(r[0]) * 0.99 && e(r[9]) >= e(r[1]) * 0.99, r); }
  let r = await ask(o, [S(10, 0)]); check("10 reps with 0 left on a plan of 0-1: 10 reps again, no more", r.load === 80 && r.reps === 10, r);
  for (const [plan, q, last] of [["0-1", 0, 8], ["1-2", 1, 9]]) { r = await ask({ rg: "8-12", plan }, [S(10, q), S(10, q), S(last, 2)]); check(`${plan}: a day that asked 2 in reserve, target met, takes no rep off the next target`, r.load === 80 && r.reps === 10, r); }
  r = await ask(o, [S(10, 0), S(10, 0), S(7, 2)]); check("... but a day that was a rep or more worse does", r.load < 80 || r.reps < 10, r);
  r = await ask(o, [S(10, 1)]); check("the high end logged: the same target as before, 10 reps", r.load === 80 && r.reps === 10, r);
  // what the reviewers found, 1 Jan
  r = await ask({ rg: "8-12", plan: "1-2" }, [S(10, 2), S(10, 0), S(10, 0)]); check("the same reps with 2 fewer in reserve is a loss: an older session does not hold the target up", r.reps < 10, r);
  r = await ask({ ...o, flags: ["", "P5"] }, [S(10, 0), S(10, 2, 77.5), S(10, 2, 77.5)]); check("a lighter load after pain: not 80 kg again", r.load === 77.5, r);
  r = await ask(o, [S(10, 0), S(13, 3, 70)]); check("a load taken down by over 10%: no jump back", r.load <= 77.5, r);
  r = await ask({ rg: "8-12", plan: "2-4", strict: "careful" }, [S(20, 3)]); check("3 left on a plan of 3-5: the load still goes up by 10% at most", r.load <= 88, r);
  r = await ask({ rg: "8-12", plan: "0-1, last set F" }, [[[80, 10, 1], [80, 9, 1], [80, 9, 0]]]); check("the last set is planned to failure: 0 left there adds nothing", r.load === 80 && r.reps === 10, r);
  r = await ask({ rg: "8-12", plan: "0-1, last set F" }, [[[80, 10, 1], [80, 10, 0]]]); check("... also when the app cut the last set that day", r.load === 80 && r.reps === 10, r);
  for (const [name, flags, hist] of [["pain at 80 kg, then 77.5 kg", ["P5"], [S(10, 0), S(10, 2, 77.5)]], ["80 kg, pain at 80 kg, then 77.5 kg", ["", "P5"], [S(10, 0), S(10, 0), S(10, 2, 77.5)]], ["bad form at 80 kg, then 77.5 kg", ["FM"], [S(10, 0), S(10, 2, 77.5)]]]) { r = await ask({ ...o, flags }, hist); check(`${name}: not 80 kg again`, r.load === 77.5, r); }
  r = await ask({ rg: ["4-6", "8-12"], plan: "0-1", flags: ["P6"] }, [S(5, 0, 100), S(9, 1, 85)]); check("pain on the heavy day, then a light day: less than 100 kg", r.load < 100, r);
  r = await ask({ rg: ["6-10", "12-15"], plan: ["2", "2", "0", "0"] }, [S(8, 2, 100), S(13, 2, 85), S(8, 0, 100), S(13, 0, 85)]); check("the plan itself asks 2 fewer in reserve: 8 reps with that is a met target", r.load === 100 && r.reps >= 6, r);
  for (const n of [10, 8]) { r = await ask({ rg: "8-12", plan: ["2-3", "1-2", "0-1", "2-3"] }, [S(n, 2), S(n, 1), S(n, 0)]); check(`${n} reps each week while the reserve went 2, 1, 0 is a loss: fewer than ${n} with 2-3 in reserve, or less load`, r.load < 80 || r.reps < n, r); }
  for (const [n, rg, hist] of [["a heavy and a light day", ["4-6", "8-12"], [S(6, 2, 100), S(8, 2, 92.5)]], ["one rep range", "8-12", [S(10, 2, 60)]]]) { const m = await h.ev(`(() => { const o = ${JSON.stringify({ rg, plan: ["2", "2", "0", "0"], place: [0, 3] })}, hist = ${JSON.stringify(hist)}, low = k => [2, 2, 0, 0][k % 4], out = hist.map(s => s[0][0] * (30 + s[0][1])); for (let k = hist.length; k < 25; k++) { const a = ASK(o, hist); out.push(a.load * (30 + a.reps)); hist.push(a.s.slice(0, 3).map(r => [a.load, r, low(k)])); } return JSON.stringify(out); })()`).then(JSON.parse); check(`${n}, the plan goes 2, 2, 0, 0 and the lift is first and later in turn, each target met: the end is not lower than the first round`, m.slice(-4).every((v, i) => v >= m[4 + (21 + i) % 4] * 0.97), m); }
  r = await ask({ rg: "8-12", plan: "1-2", place: [0, 0, 3, 0, 0] }, [S(10, 1), S(10, 0), S(10, 0), S(10, 0)]); check("10 reps with 1 left, then 10 with 0 left, once later in the session: a loss, not 10 reps with 1-2 left", r.load < 80 || r.reps < 10, r);
  // a real miss still lowers the target
  r = await ask(o, [S(7, 0)]); check("7 reps with 0 left where the plan asks 8: less load", r.load < 80, r);
  r = await ask(o, [S(10, 0), S(8, 0), S(6, 0)]); check("two worse sessions in a row, the last under the range: less load", r.load < 80, r);
  r = await ask({ rg: "8-12", plan: "1-2" }, [S(10, 0)]); check("0 left where the plan asks 1-2 is harder than the plan: a lower target", r.load === 80 && r.reps < 10, r);
  await h.browser.close();
})();
