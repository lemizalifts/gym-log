/* Kyle, 27 Dec: preacher curls came after hammer curls and gave fewer reps, and the coach read that as less strength.
   A weaker session that came after 2 or more other sets for the same muscle does not set the next target of a lift that comes first. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2027-01-08T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = o => {
    const E = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }, P = "Machine curl", H = "DB hammer curl", day = [21, 28, 35];
    for (const n of [P, H, "Leg extension"]) if (!D.lib.some(v => v && v[0] === n)) { const v = [n]; libCredSet(v, CAT.find(c => c.name === n)?.cred || MUSC.map((_, k) => k === 2 ? 1 : 0)); D.lib.push(v); }
    let r = 900; const mk = (n, week, sets, at, f = {}) => ({ added: true, orig: n, r: r++, week, day: "D2", name: n, plain: n, sets: 3, reps: "10-15", rir: "0-1", last: "", load: sets.length ? String(sets[0][0]) : "", flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", lpd: "", at,
      s: Array.from({ length: Math.max(5, sets.length) }, (_, k) => sets[k] ? { ...E, load: String(sets[k][0]), reps: String(sets[k][1]), rir: String(sets[k][2]) } : { ...E }), ...f });
    const T = (w, hh) => isoDay(new Date(start.getTime() + ((w - 1) * 7 + dayOff("D2", w)) * 864e5 + 432e5)) + "T" + hh; rows = [];
    o.hist.forEach((z, i) => { rows.push(mk(P, i + 1, z.sets, z.at === "" ? "" : T(i + 1, "17:30"), z.f)); if (z.other) rows.push(mk(z.other, i + 1, Array.from({ length: z.n ?? 3 }, () => [15, 10, 0]), z.at === "" ? "" : T(i + 1, z.after ? "17:50" : "17:10"))); if (z.top) rows.push(rows.splice(-2, 1)[0]); });
    const dn = o.done ?? (o.second ? 3 : 0), w = o.hist.length + 1, x = mk(P, w, [], ""), y = mk(H, w, dn > 0 && dn !== true ? Array.from({ length: dn }, () => [15, 10, 0]) : dn ? [[15, 10, 0], [15, 9, 0], [15, 8, 0]] : [], dn ? T(w, "17:10") : ""); rows.push(...(o.second ? [y, x] : [x, y]));
    if (o.rg) rows.forEach(v => { v.reps = o.rg; v.rir = "0"; }); if (o.ez) y.s.slice(0, 3).forEach(z => { z.rir = "4"; }); if (o.blank) y.s.forEach(z => { z.rir = ""; }); if (o.by) { y.plain = y.name = o.by; }
    settings.strict = o.strict || ""; x.rirBase = o.base || "0"; if (o.base) x.rir = o.rir;
    settings.ill = o.ill || null; settings.hold = o.hold ? "2026-12-20" : ""; biasCache = null; r3Memo = null; gapMemo = null; const c = coach(x); return { load: c.load, reps: c.reps, why: c.why, ahead: rows.filter(v => v.plain === P).map(v => typeof ORD === "undefined" ? 0 : ORD.aheadN(v)) }; }`);
  const sim = o => h.ev(`JSON.stringify(SIM(${JSON.stringify(o)}))`).then(JSON.parse), H = "DB hammer curl";
  const S = (a, w = 50) => a.map(r => [w, r, 0]), first = { sets: S([15, 14, 12]) }, late = (a, o = {}) => ({ sets: S(a, o.w), other: H, ...o });

  const alone = await sim({ hist: [first] });
  let r = await sim({ hist: [first, late([13, 11, 9])] });
  check("the sets before the lift are counted from the times", r.ahead.join() === "0,3,0", r.ahead);
  check("13, 11, 9 after hammer curls: the target is that of 15, 14, 12", r.load === alone.load && r.reps === alone.reps, { alone, r });
  check("... and the reason says so", /other sets for this muscle first/.test(r.why) && !/last time (looks|was)/.test(r.why), r.why);
  r = await sim({ hist: [first, late([10, 8, 7]), late([9, 8, 7])] });
  check("two such sessions in a row do not lower the load", r.load === alone.load && r.reps === alone.reps, r);
  r = await sim({ hist: [first, late([8, 7, 6])] });
  check("a set under the range after hammer curls is not a failed load", r.load === alone.load, r);

  const dl = await h.ev(`(() => { const x = rows.find(v => v.plain === "Machine curl" && v.week === 3), k = settings.deloadW; coach(x); settings.deloadW = [3]; const w = coach(x).why; settings.deloadW = k; return w; })()`);
  check("a week that becomes a deload week keeps no order text", /^Deload/.test(dl) && !/other sets/.test(dl), dl);

  // what must stay as it was
  const old = async o => { await h.ev(`window._so = ORD.same; ORD.same = (x, ss) => { x._late = null; return ss; }`); const v = await sim(o); await h.ev(`ORD.same = window._so`); return v; };
  for (const [name, o] of Object.entries({
    "the lift is second today too": { second: true, hist: [first, late([10, 8, 7]), late([9, 8, 7])] },
    "hammer curls were done first today": { done: true, hist: [first, late([10, 8, 7]), late([9, 8, 7])] },
    "hammer curls came after the lift": { hist: [first, late([10, 8, 7], { after: true })] },
    "one other set before it": { hist: [first, late([10, 8, 7], { n: 1 })] },
    "another muscle before it": { hist: [first, late([10, 8, 7], { other: "Leg extension" })] },
    "no times": { hist: [first, late([10, 8, 7], { at: "" })] },
    "no session with the lift first": { hist: [late([12, 11, 9]), late([10, 8, 7])] },
    "the late session was the stronger one": { hist: [first, late([18, 16, 15])] },
    "pain": { hist: [first, late([10, 8, 7], { f: { flag: "P4" } })] },
    "pain on the session with the lift first": { hist: [{ ...first, f: { flag: "P5" } }, late([10, 8, 7])] },
    "a load 10% lower, as after a break": { hist: [first, late([12, 11, 10], { w: 45 })] },
    "another load in between": { hist: [first, late([12, 11, 9], { w: 44 }), late([10, 8, 7])] },
    "the first session back after illness": { ill: { s2: "2|D2" }, hist: [first, late([10, 8, 7])] },
    "Hold progress is on": { hold: true, hist: [first, late([10, 8, 7])] },
    "form gave out": { hist: [first, late([10, 8, 7], { f: { flag: "FM" } })] },
    "0 reps": { hist: [first, late([10, 8, 0])] },
    "a lighter load on purpose": { hist: [first, late([13, 12, 11], { w: 40 })] },
    "over 21 days since the lift was first": { hist: [first, late([10, 8, 7]), late([10, 8, 7]), late([10, 8, 7])] },
  })) { const a = await sim(o), b = await old(o); check(`${name}: nothing changes`, JSON.stringify(a) === JSON.stringify(b), { a, b }); }
  /* Kyle, 31 Dec: "I do 100kg for 8 reps when it is the first exercise ... if that same exercise was done as the 3rd exercise then it would be less".
     The size is from the studies (gates.js): 1% of strength for each hard set before it, half for a helper muscle, 6% at most. */
  await h.ev(`settings.exp = "3plus"; settings.dob = ""; settings.age = 30; for (const [n, c] of [["Leg day lift", { 2: 1 }], ["Row test", { 11: 1, 2: 0.5 }]]) { const v = [n]; libCredSet(v, MUSC.map((_, k) => n === "Row test" && k === 2 ? 0 : c[k] || 0)); D.lib.push(v); }
    { const v = ["Pulldown test"]; libCredSet(v, MUSC.map((_, k) => k === 11 ? 1 : k === 14 ? 0.5 : 0)); D.lib.push(v); }
    window.BI = MUSC.indexOf("Biceps"); for (const n of ["Machine curl", "DB hammer curl"]) { const v = D.lib.find(r => r && r[0] === n); libCredSet(v, MUSC.map((_, k) => k === BI ? 1 : 0)); }`);
  const at100 = { sets: S([8, 7, 6], 100) }, now = o => sim({ rg: "6-10", hist: [at100], ...o });
  const free = await now({}); check("first last time and first today: the full target, 8 reps", free.load === 100 && free.reps === 8, free);
  r = await now({ second: true }); check("3 hard sets for this muscle come first today: the same load, 7 reps", r.load === 100 && r.reps === 7, r);
  check("... the reason names the cause and the size", /other hard sets for this muscle come first/.test(r.why) && /3%/.test(r.why), r.why);
  const done = await now({ second: true, done: true }); check("the same answer when those sets are done", done.load === r.load && done.reps === r.reps, done);
  r = await now({ second: true, done: true, ez: true }); check("easy sets (4 left) before it take nothing off", r.load === 100 && r.reps === 8, r);
  r = await now({ second: true, done: true, blank: true }); check("sets with no reps in reserve logged count as the plan says", r.load === 100 && r.reps === 7, r);
  r = await now({ second: true, by: "Leg extension" }); check("leg work before it: the full target", r.load === 100 && r.reps === 8, r);
  r = await now({ second: true, by: "Pulldown test" }); check("a helper muscle counts half: 7 reps", r.load === 100 && r.reps === 7 && r.ahead[1] === 1.5, r);
  { const n = k => h.ev(`(() => { SIM({ rg: "6-10", second: true, hist: [${JSON.stringify({ sets: S([10, 9, 8], 100) })}] }); const x = rows[rows.length - 1]; for (let j = 3; j < ${k}; j += 3) rows.push({ ...rows[rows.length - 2 - j / 3 + 1], r: 990 + j }); const c = coach(x); return [c.load, c.reps, ORD.placer(x).loss(x)].join(); })()`), a = await n(6), b = await n(12);
    check("6% is the most: 12 sets before it give the target of 6", a === b && /,0\.06$/.test(a), { a, b }); }
  r = await sim({ rg: "8-12", second: true, hist: [at100] }); check("reps under the range: less load instead", r.load < 100 && r.load >= 92.5 && r.reps >= 8, r);
  r = await sim({ rg: "6-10", second: true, hist: [{ ...late([6, 6, 5], { w: 100 }) }] }); check("late last time and late today: nothing comes off twice", r.load === 100 && r.reps === 6, r);
  r = await sim({ rg: "6-10", hist: [late([6, 6, 5], { w: 100 })] }); check("6 reps late last time, first today: 7 or 8, not 6", r.load === 100 && r.reps >= 7 && r.reps <= 8, r);
  r = await sim({ rg: "6-10", hist: [late([5, 5, 4], { w: 100 })] }); check("5 reps late is not a failed load when the lift comes first", r.load === 100, r);
  r = await now({ second: true, strict: "push", base: "0", rir: "0" }); check("Push, plan at 0 in reserve: a smaller loss, never more than when it is first", r.load === 100 && r.reps === 8, r);
  { const std = await now({ second: true, strict: "std", base: "1", rir: "1" }), push = await now({ second: true, strict: "push", base: "1", rir: "0" }), first = await now({ strict: "push", base: "1", rir: "0" });
    check("Push that already has 1 fewer in reserve gets no second bonus", push.reps <= first.reps && push.reps - std.reps <= 1, { std, push, first }); }
  r = await sim({ rg: "6-10", second: true, hist: [at100, late([8, 7, 6], { w: 100 }), at100] }); check("100x8 done in this place before, and nothing worse since: not less than that", r.load === 100 && r.reps === 8, r);
  r = await sim({ rg: "6-10", second: true, hist: [at100, late([6, 5, 5], { w: 100 }), at100] }); check("... and a lifter who lost a lot: own misses do not change the number", r.load === 100 && r.reps === 7, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", second: true, done: true, hist: [${JSON.stringify(at100)}, ${JSON.stringify(at100)}, ${JSON.stringify(at100)}] }); const x = rows[rows.length - 1]; x.at = x.at || rows[rows.length - 2].at.replace("17:10", "17:40"); Object.assign(x.s[0], { reps: "6", rir: "0", load: "100" }); r3Memo = null; return r3Of(x); })())`));
  check("6 late today after 8 first: the first-set rule does not call it a bad day", r === null, r);
  const tg = second => h.ev(`(() => { SIM({ rg: "6-10", second: ${second}, hist: [${JSON.stringify(at100)}] }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)); return setReps(x, coach(x)).join(); })()`);
  r = [await tg(false), await tg(true)]; check("late, the later sets fall less than when it is first, and never rise", r[0] === "8,7,6" && r[1] === "7,6,5", r);
  r = await now({ second: true, done: 0 }); check("the lift above is planned but not done yet: the full target", r.load === 100 && r.reps === 8, r);
  r = await now({ second: true, hold: true }); check("Hold progress, late today: fewer reps, not a failed session", r.load === 100 && r.reps === 7, r);
  r = await sim({ rg: "6-10", hold: true, hist: [late([6, 6, 5], { w: 100 })] }); check("Hold progress, first today: not more than last time", r.load === 100 && r.reps === 6, r);
  r = await now({ second: true, done: true, by: "Pulldown test" }); check("... and a helper muscle counts the same when it is done", r.reps === 7 && r.ahead[1] === 1.5, r);
  /* Kyle, 31 Dec: "it gets adjusted down then I keep going easy in the gym just to hit my target, and then the number just keeps getting adjusted downward".
     The lower target is for today only: a lifter who does exactly the target each time, 14 sessions first or third, never gets less in the same place. */
  { const work = v => { const [, w, n] = v.split(/[:x]/); return w * (30 + +n); }, run = (pat, w = 100, r0 = 8, rg = "6-10", q = "0", plan = 0, done = 3) => h.ev(`(() => { const plan = ${plan}, S0 = start, hist = [{ sets: [0, 1, 2].slice(0, ${done}).map(k => [${w}, ${r0} - k, ${q}]), ...(plan ? { other: "DB hammer curl", n: ${pat[0]}, top: true } : {}) }], out = [], pat = ${JSON.stringify(pat)}; for (let w = 2; w <= 14; w++) { const n = pat[(w - 1) % pat.length]; start = new Date(+S0 - (w - 4) * 6048e5);
      SIM({ rg: "${rg}", second: n > 0 || plan > 0, done: n, base: "${q}", rir: "${q}", hist }); rows[rows.length - (n || plan ? 2 : 1)].sets = plan || n || 3; if (plan) rows.forEach(v => { if (v.plain === "DB hammer curl") v.sets = plan; }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x), s = setReps(x, c); out.push(n + ":" + c.load + "x" + c.reps);
      hist.push({ sets: s.slice(0, ${done}).map(r => [c.load, r, ${q}]), ...(n || plan ? { other: "DB hammer curl", n, top: plan > 0 } : {}) }); } start = S0; return out.join(" "); })()`);
    for (const [name, want, ...o] of [["always first", "0:100x8", [0]], ["always third", "3:100x7", [3]], ["first, third, first", "0:100x8 3:100x7", [0, 3]], ["two first, two third", "0:100x8 3:100x7", [0, 0, 3, 3]]]) { r = await run(...o); check(`only meets each target, ${name}: the target never slides down`, [...new Set(r.split(" "))].sort().join(" ") === want, r); }
    for (const [name, want, ...o] of [["20 kg, 3 weeks first, 3 weeks late", "0:20x5", [0, 0, 0, 5, 5, 5], 20, 5, "4-6", "1"], ["20 kg, under the range when late", "0:20x8", [0, 0, 3, 3], 20, 8, "8-12"],
      ["20 reps, 6 sets before", "0:100x20", [0, 6], 100, 20, "12-20"]]) { r = await run(...o); check(`... ${name}: the full target comes back each time`, r.split(" ").filter(v => v[0] === "0").every(v => work(v) >= work(want)), r); }
    r = (await run([2], 100, 15, "10-15", "0", 4)).split(" "); check("4 sets planned before it, 2 done each week: the target does not slide", r.every((v, k) => !k || +v.split("x")[1] >= +r[k - 1].split("x")[1]), r);
    r = (await run([3, 3, 0], 40, 12, "8-12", "1", 3, 1)).split(" "); check("1 set a week, and the lift above is left out each third week: the target does not slide", +r.at(-1).split("x")[1] >= +r[0].split("x")[1] || +r.at(-1).split(/[:x]/)[1] > 40, r);
    r = (await run([5, 0, 0], 40, 18, "12-20", "0", 5)).split(" ").map(v => +v.split("x")[1]); check("5 sets planned before it, done each third week: the target does not slide", Math.max(...r.slice(-3)) >= Math.max(...r.slice(0, 3)), r);
    r = await run([0, 2, 4, 5, 3, 1], 100, 8, "8-12"); const e = [...r.matchAll(/:([\d.]+)x(\d+)/g)].map(v => v[1] * (30 + +v[2])); check("another place each week, from the lowest reps of the range: no slide", Math.min(...e.slice(6)) >= Math.min(...e.slice(0, 6)), r); }
  r = await sim({ rg: "8-12", hist: [{ sets: S([12, 11, 10], 20) }, late([8, 8, 8], { w: 17.5 }), late([8, 8, 8], { w: 17.5 })] }); check("a real loss still counts: 20 x 12 first, then 17.5 x 8 late twice, is not 20 kg today", r.load < 20, r);
  r = await sim({ rg: "8-12", hist: [{ sets: S([12, 11, 10], 20) }, late([12, 11, 10], { w: 17.5 })] }); check("... and 17.5 x 12 late is less than 20 x 12 late would be: not 20 kg today", r.load < 20, r);
  r = await sim({ rg: "6-8", hist: [{ sets: S([11, 10, 9], 20) }, { sets: S([9, 8, 7], 20) }] }); check("an off day over the top of the range holds the reps of last time, not the top of the range", /off day/.test(r.why) && r.reps === 9, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", second: true, done: 3, hist: [1, 2].map(k => ({ sets: [[60, 10, 4], [100, 8, 0], [100, 7, 0]], other: "DB hammer curl", n: k === 2 ? 0 : 3, top: true })) }); const c = coach(rows[rows.length - 1]); return { load: c.load, reps: c.reps, why: c.why }; })())`)); check("a light first set, and the lift above was left out last time: the target comes from the heavy sets", r.load === 100 && r.reps >= 7 && r.reps <= 9, r);
  r = await sim({ rg: "12-15", second: true, done: 5, hist: [{ sets: [[20, 12, 0], [17.5, 11, 0], [17.5, 10, 0]] }, { sets: [[20, 10, 0], [17.5, 10, 0], [17.5, 9, 0]], other: H, n: 5 }] }); check("2 reps under the range after 5 sets is the place, not a failed load", r.load === 20, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "8-12", second: true, base: "1", rir: "1", hist: [{ sets: [[100, 12, 1], [100, 11, 1], [100, 10, 1]] }, { sets: [[100, 8, 1], [100, 7, 1], [100, 6, 1]], other: "DB hammer curl", n: 3 }] }); const x = rows[rows.length - 1]; return setReps(x, coach(x)); })())`)); check("after a weak late session the later sets still fall", r[2] < r[0], r);
  r = await sim({ rg: "4-6", second: true, hist: [{ sets: S([4, 4, 4], 250), f: { flag: "P4" } }] }); check("pain, 3 sets before it, small steps: the load of last time or a little less, not a third less", r.load <= 250 && r.load >= 225, r);
  // faults that the reviewers found, 31 Dec
  r = await sim({ rg: "1-3", second: true, hist: [{ sets: S([2, 2, 2], 200) }] }); check("a plan of 1-3 reps keeps a target late in the session", !!r.load && r.load <= 200 && r.reps >= 1 && r.reps <= 2, r);
  r = await sim({ rg: "3-5", second: true, hist: [{ sets: S([1, 1, 1], 200) }] }); check("... and after singles too", !!r.load && r.load <= 200, r);
  r = await now({ second: true, strict: "push", base: "0", rir: "0", hist: [late([10, 9, 8], { w: 100 })] }); check("Push in the same place as last time: the 2.5 points do not add a rep", r.load === 100 && r.reps === 10, r);
  { const o = { rg: "12-20", base: "0", rir: "0", hist: [late([12, 10, 9], { w: 100 })] }, a = await sim({ ...o, strict: "std" }), b = await sim({ ...o, strict: "push" }); check("... and Push never asks for less than Standard when the lift comes first", b.load === a.load && b.reps === a.reps, { a, b }); }
  r = await sim({ rg: "6-10", hist: [late([6, 6, 5], { w: 100, f: { flag: "P6" } })] }); check("pain last time, first today: not more than last time", r.load === 100 && r.reps === 6, r);
  r = await sim({ rg: "8-12", hist: [late([10, 9, 8], { w: 100, f: { flag: "FM" } })] }); check("bad form last time, first today: not more than last time", r.load === 100 && r.reps <= 10, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-12", hist: [${JSON.stringify(late([6, 6, 5], { w: 45, n: 5 }))}] }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), keep = settings.units; settings.units = { ...keep, w: "lb" }; const c = coach(x), lb = lbv(mk(x)); settings.units = keep; return { ...c, lb, tr: 0 }; })())`));
  check("a machine in pounds with a load saved in kg: whole reps, at most 2 more", r.lb && r.reps <= 8 && !/\.\d{3}/.test(r.why), r);
  r = await sim({ rg: "12-15", second: true, hist: [{ sets: S([13, 12, 11], 7.5) }] }); check("the next lighter weight is a third lighter: the same load, up to 2 reps under the range", r.load === 7.5 && r.reps >= 10 && r.reps <= 12, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", second: true, done: true, hist: [${JSON.stringify(at100)}] }); const x = rows[rows.length - 1], a = coach(x).reps; rows[rows.length - 2].at = "2027-01-08T08:40"; Object.assign(x.s[0], { reps: "6", rir: "0", load: "100" }); liveCalibrate(x, 0); return [a, coach(x).reps, !!x.at]; })())`));
  check("the target stays after set 1 is saved, before the sheet answers", r.join() === "7,7,true", r);
  r = await h.ev(`(() => { SIM({ rg: "6-10", second: true, done: true, hist: [${JSON.stringify(at100)}] }); const x = rows[rows.length - 1], y = rows[rows.length - 2]; Object.assign(x.s[0], { reps: "6", rir: "0", load: "100" }); x.at = y.at; const a = ORD.aheadN(x); x.at = y.at.replace(":10", ":11"); return [a, ORD.aheadN(x)].join(); })()`); check("the same minute: place not known. One minute later: 1 set", r === ",1", r);
  // the second review: a late lift is never harder than the same lift done first, on no set, and never under the plan's lowest reps
  { const bad = JSON.parse(await h.ev(`JSON.stringify((() => { const bad = []; let s = 11; const R = n => (s = s * 16807 % 2147483647) % n, pick = a => a[R(a.length)];
      for (let i = 0; i < 300; i++) { const rg = pick(["1-3", "3-5", "4-6", "5-8", "8-12", "12-20"]), [lo, hi] = range(rg), w = pick([5, 7.5, 20, 100, 200]), a = Math.max(1, lo - 1 + R(hi - lo + 3)), q = pick([0, 0, 1, 2]), base = pick(["0", "1", "2"]), strict = pick(["careful", "std", "push"]), late = R(2);
        settings.dob = i % 5 ? "" : "1953-01-01"; const o = { rg, base, strict, rir: shiftRir(base, STRICT[strict][1]), n: 0, hist: [{ sets: [0, 1, 2].map(k => [w, Math.max(1, a - k), q]), ...(late ? { other: "DB hammer curl", n: 1 + R(5) } : {}) }] };
        const get = second => { SIM({ ...o, second, done: second ? 1 + i % 5 : 0 }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), y = rows.find(v => v.plain === "DB hammer curl" && v.week === x.week); biasCache = null; const c = coach(x); return { c, x, s: setReps(x, c), last: c.none ? 0 : c.load }; }, A = get(false), B = get(true);
        if (A.c.none || B.c.none) { if (B.c.none && !A.c.none) bad.push(["no target", o]); continue; }
        if (A.c.load === B.c.load && B.s.some((v, k) => v > A.s[k] && !(k && !B.c.order)))   // no order = the same place as last time: the later sets keep their own numbers
          bad.push(["harder", A.s, B.s, o]); if (B.c.load * (30 + B.c.reps + B.c.t) > A.c.load * (30 + A.c.reps + A.c.t) + 1e-6) bad.push(["stronger", A.c, B.c, o]);
        if (Math.min(...B.s) < Math.min(...A.s, lo > 5 ? Math.max(5, lo - 2) : lo)) bad.push(["under the lowest reps", A.s, B.s, B.c.load, o]); }
      settings.dob = ""; return bad; })())`)); check("300 random lifts: late is never harder on any set, and never under the lowest reps", !bad.length, { n: bad.length, first: bad.slice(0, 2) }); }
  // the twelfth review: Hold progress, pain and form flags, a fixed late place, a big step in a range from 4 reps
  { const L = (n, k, f) => ({ sets: [0, 1, 2].map(j => [40, n - j, 1]), f, ...(k ? { other: H, n: k } : {}) }), q = { rg: "8-12", base: "1", rir: "1" };
    r = await sim({ ...q, hold: true, hist: [L(12, 0), L(10, 4)] }); check("Hold progress: first, late with its target met, first again: 12 reps, not 10 and not 13", r.load === 40 && r.reps === 12, r);
    for (const [name, flag] of [["pain", "P4"], ["bad form", "FM"]]) { const F = { flag };
      for (const second of [false, true]) { r = await sim({ ...q, second, done: second ? 4 : 0, hist: [L(12, 0), L(10, 4, F)] }); check(`${name} last time, ${second ? "late" : "first"} today: the reps of last time, not more and not less`, r.load === 40 && r.reps === 10 && !/muscle/.test(r.why), r); }
      r = await sim({ ...q, hist: [L(12, 0), L(10, 4, F), L(10, 4)] }); check(`... a session without ${name} after it, first today: the full target is back`, r.load === 40 && r.reps >= 12 && r.reps <= 13, r);
      r = await sim({ ...q, second: true, done: 4, hist: [L(12, 0), L(10, 4, F), L(10, 0)] }); check(`... first with the same reps after ${name}, late today: no second loss`, r.load === 40 && r.reps === 10, r);
      r = await sim({ ...q, hist: [L(12, 0, F), { sets: [[37.5, 12, 1], [37.5, 11, 1], [37.5, 10, 1]], other: H, n: 4 }] }); check(`... ${name} at 40 kg, then 37.5 kg without it: not the 40 kg session again`, !/from/.test(r.why), r); }
    const at = (w, a, n) => ({ sets: a.map(v => [w, v, 0]), ...(n ? { other: H, n } : {}) }), late0 = (rg, done, ...hist) => sim({ rg, base: "0", rir: "0", ...(done ? { second: true, done } : {}), hist });
    const P8 = o => ({ ...o, f: { flag: "P8" } });
    const run2 = (o, flag, pat = [4, 0], weeks = 20) => h.ev(`(() => { const S0 = start, hist = [{ sets: [12, 11, 10].map(v => [40, v, 1]) }], out = []; for (let w = 2; w <= ${weeks}; w++) { const n = ${JSON.stringify(pat)}[(w - 2) % ${pat.length}], P = n && (w - 2) % ${pat.length} === ${pat.length - 2}; start = new Date(+S0 - (w - 4) * 6048e5); SIM({ rg: "8-12", base: "1", rir: "1", second: n > 0, done: n, hist, ...${JSON.stringify(o)} });
      const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); out.push(c.load + "x" + c.reps); hist.push({ sets: setReps(x, c).slice(0, 3).map(v => [c.load, v, 1]), ...(n ? { other: "DB hammer curl", n, f: { flag: P ? ${JSON.stringify(flag)} : "" } } : {}) }); } start = S0; return out.join(" "); })()`);
    for (const flag of ["P4", "FM"]) { r = (await run2({}, flag)).split(" "); check(`${flag} each time the lift is late, 19 sessions, each target met: no slide`, r.every(v => +v.split("x")[0] >= 40 && +v.split("x")[1] >= 10), r); }
    r = (await run2({}, "P4", [3, 3, 0], 32)).split(" ").filter((v, k) => k % 3 === 2); check("first, late, late with P4, 31 sessions, each target met: no slide after the first cycle", new Set(r.slice(1)).size === 1, r);
    r = await late0("8-12", 4, at(100, [8, 7, 6]), P8(at(95, [8, 7, 6], 4)), at(95, [8, 7, 6])); check("95 kg with pain late, then 95 kg first: late again asks 95 kg, not one step less each round", r.load === 95 && r.reps === 8, r);
    r = await late0("8-12", 4, at(100, [8, 7, 6]), P8(at(95, [8, 7, 6], 4)), at(90, [8, 7, 6])); check("... but not when the session after it was worse", r.load < 95, r);
    for (const [rg, r0, late] of [["8-12", 8, 4], ["12-15", 12, 7]]) { r = await late0(rg, 4, at(100, [r0, r0 - 1, r0 - 2]), P8(at(100, [late, late, late], 4)), at(100, [r0, r0 - 1, r0 - 2])); check(`... and ${late} reps of a session stopped by pain are no target in ${rg}`, r.reps >= r0 && r.load < 100, r); }
    r = await late0("6-10", 0, at(100, [10, 9, 8]), P8(at(100, [8, 7, 6], 4)), at(95, [10, 9, 8])); check("pain at 100 kg, then 95 kg on purpose: not 100 kg again", r.load === 95, r);
    r = await late0("6-10", 0, at(100, [10, 9, 8]), P8(at(95, [9, 8, 7], 4)), at(95, [9, 8, 7])); check("... and when the load went down in the session with pain itself", r.load === 95, r);
    for (const [rg, w, v, a, n] of [["8-12", 60, 55, 10, 6], ["6-10", 100, 95, 7, 4]]) { r = await sim({ rg, base: "1", rir: "1", hist: [at(w, [a, a - 1, a - 2]), P8(at(v, [a, a - 1, a - 2], n)), at(v, [a, a - 1, a - 2])].map(h => ({ ...h, sets: h.sets.map(z => [z[0], z[1], 1]) })) }); check(`... ${v} kg where the coach asks ${w} kg in that place: not ${w} kg again`, r.load === v, r); }
    r = await late0("10-15", 0, at(40, [10, 9, 8]), P8(at(37.5, [10, 9, 8], 4)), at(37.5, [10, 9, 8])); check("... also when the coach had to lower the load for the place: as before the change, 37.5 kg", r.load === 37.5, r);
    r = await sim({ ...q, hist: [L(12, 0), L(10, 4, { flag: "P4" }), L(10, 0)] }); check("first, late with pain, first with the same reps: that session again, as before the change", r.load === 40 && r.reps === 10 && !/other sets/.test(r.why), r);
    r = await h.ev(`(() => { SIM({ rg: "8-12", base: "1", rir: "1", hist: ${JSON.stringify([L(12, 0), L(10, 4), L(10, 4, { flag: "P4" })])} }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), k = settings.deloadW; settings.deloadW = [3]; const c = coach(x); settings.deloadW = k; return { load: c.load, reps: c.reps, why: c.why }; })()`); check("pain in the deload week before, first today: not more reps than last time", r.load === 40 && r.reps === 10, r);
    r = await sim({ ...q, hold: true, ill: { s2: "2|D2" }, hist: [L(12, 0), L(10, 4)] }); check("Hold progress, a session back after illness: last time again, as before the change", r.load === 40 && r.reps === 10, r);
    r = await sim({ rg: "6-10", base: "1", rir: "1", hist: [{ sets: [[5, 6, 1], [5, 5, 1], [5, 5, 1]] }, { sets: [10, 9, 8].map(v => [4, v, 1]), other: H, n: 5 }] }); check("light weights: one step lighter late with the top reps, then first again: the full load comes back", r.load === 5 && r.reps >= 6, r);
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", base: "1", rir: "1", hist: [{ sets: [[5, 6, 1], [5, 5, 1], [5, 5, 1]] }, { sets: [10, 9, 8].map(v => [4, v, 0]), other: "DB hammer curl", n: 5 }] });
      rows.filter(v => v.plain === "Machine curl").forEach(v => { v.rir = "1"; }); biasCache = r3Memo = gapMemo = null; const c = coach(rows.find(v => v.plain === "Machine curl" && !loggedSets(v))); return { load: c.load, reps: c.reps, why: c.why }; })())`)); check("... but not when those top reps left nothing in reserve", r.load === 4, r);
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", base: "1", rir: "1", hist: [{ sets: [7, 6, 5].map(v => [40, v, 1]) }, { sets: [16, 15, 14].map(v => [32.5, v, 1]), other: "DB hammer curl", n: 5 }, { sets: [8, 7, 6].map(v => [40, v, 0]) }] });
      rows.filter(v => v.plain === "Machine curl").forEach(v => { v.reps = v.week % 2 ? "6-10" : "12-15"; }); biasCache = r3Memo = gapMemo = null; const c = coach(rows.find(v => v.plain === "Machine curl" && !loggedSets(v))); return { load: c.load, reps: c.reps, why: c.why }; })())`)); check("a light day after a heavy day that looks low: not the heavy load with the light day's reps", r.load < 40 && r.reps >= 12, r);
    r = await late0("10-15", 8, at(100, [9, 8, 8], 4)); { const first = await late0("10-15", 0, at(100, [9, 8, 8])); check("the first session ever was late and under the range: the load was too heavy, as before the change", r.load <= first.load && first.load < 100, { r, first }); }
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", base: "1", rir: "1", second: true, done: 4, hist: [{ sets: [[5, 5, 2], [5, 4, 2], [5, 3, 2]] }] }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); return { load: c.load, reps: c.reps, why: c.why, s: setReps(x, c) }; })())`));
    check("light dumbbell, 1 rep under the range with a rep more in reserve than planned: one late day does not move it a size down", r.load === 5 && r.reps >= 4 && r.reps <= 6, r);
    r = JSON.parse(await h.ev(`JSON.stringify((() => { const T = (k, n) => ({ sets: [[5, k, 1], [5, 5, 1], [5, 4, 1]], ...(n ? { other: "DB hammer curl", n } : {}) }), out = [], H0 = settings.hold; for (const hist of [[T(6), T(6), T(5, 4)], [T(6), T(6), T(5, 4), T(6)]]) { SIM({ rg: "6-10", base: "1", rir: "1", hold: true, hist }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); out.push(c.load + "x" + setReps(x, c)[0]); } return out; })())`));
    check("Hold progress, light dumbbell at the low end: after a late day set 1 asks the same as the last time in this place", r.join() === "5x6,5x6", r);
    for (const [name, sets, rir] of [["three equal sets", [[5, 7, 1], [5, 7, 1], [5, 7, 1]], "1"], ["a light first set", [[4, 8, 3], [5, 6, 2]], "2"]]) { const rg = rir === "1" ? "8-12" : "6-10";
      r = JSON.parse(await h.ev(`JSON.stringify([0, 5].map(n => { SIM({ rg: "${rg}", base: "1", rir: "${rir}", second: n > 0, done: n, hist: [{ sets: ${JSON.stringify(sets)} }] }); return coach(rows.find(v => v.plain === "Machine curl" && !loggedSets(v))).load; }))`));
      check(`light dumbbell, ${name}: late keeps the load that the first place keeps`, r.join() === "5,5", r); }
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "8-12", base: "1", rir: "1", hold: true, second: true, done: 4, hist: [{ sets: [[60, 8, 1], [60, 7, 1], [60, 6, 1]] }, { sets: [[60, 7, 2], [60, 6, 2], [60, 5, 2]], other: "DB hammer curl", n: 3 }] }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); return [c.load, ...setReps(x, c)]; })())`));
    check("Hold progress, late again: no more than last time", r[0] === 60 && r[1] <= 7, r);
    { const ask = (o, hist) => h.ev(`JSON.stringify((() => { SIM({ base: "1", ...${JSON.stringify(o)}, hist: ${JSON.stringify(hist)} }); rows.filter(v => v.plain === "Machine curl").forEach(v => { v.rir = "${o.rir}"; }); biasCache = r3Memo = gapMemo = null; const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); return [c.load, ...setReps(x, c)]; })())`).then(JSON.parse), T = (a, q, n) => ({ sets: a.map((v, k) => [5, v, [].concat(q)[k] ?? q]), ...(n ? { other: H, n } : {}) });
      r = await ask({ rg: "8-12", rir: "1", hold: true }, [T([7, 7, 7], 1), T([6, 5, 4], 1, 4)]); check("Hold progress, light dumbbell, equal sets 1 under the range: first again after a late day keeps the load and the 7 reps", r[0] === 5 && r[1] === 7, r);
      const A = T([6, 5, 5], [2, 1, 0]), B = T([5, 5, 5], [2, 1, 0], 5); r = await ask({ rg: "6-10", rir: "2", second: true, done: 5 }, [A, A, B, A, A]); check("light dumbbell, each target met, late again: the load of the first place stays", r[0] === 5, r); }
    for (const [name, pat] of [["heavy first, light after 3 sets", [0, 3]], ["heavy first, light first, then after 3 sets", [0, 0, 3]]]) {
      r = JSON.parse(await h.ev(`JSON.stringify((() => { const S0 = start, pat = ${JSON.stringify(pat)}, H = "DB hammer curl", E0 = settings.exp, A0 = settings.age, B0 = settings.dob, hist = [{ sets: [4, 3, 2].map(v => [100, v, 0]) }], out = [], re = v => v.week % 2 ? "4-6" : "8-12"; Object.assign(settings, { exp: "3plus", age: 30, dob: "" }); for (let w = 2; w <= 25; w++) { const n = pat[(w - 1) % pat.length]; start = new Date(+S0 - (w - 4) * 6048e5);
        SIM({ rg: "4-6", base: "1", rir: "0", strict: "push", hist, ...(n ? { second: true, done: n } : {}) }); rows.filter(v => v.plain === "Machine curl").forEach(v => { v.reps = re(v); }); biasCache = r3Memo = gapMemo = null;
        const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), c = coach(x); if (w % 2) out.push(c.load * (30 + c.reps)); hist.push({ sets: setReps(x, c).slice(0, 3).map(v => [c.load, v, 0]), ...(n ? { other: H, n } : {}) }); } start = S0; Object.assign(settings, { exp: E0, age: A0, dob: B0 }); return out; })())`)); check(`${name}, 24 sessions, each target met: the heavy day does not slide`, Math.min(...r.slice(-3)) >= Math.max(...r.slice(1, 4)) * 0.97, r); }
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "8-12", base: "1", rir: "1", hold: true, hist: ${JSON.stringify([L(12, 0), L(10, 4)])} }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)); return setReps(x, coach(x)); })())`)); check("Hold progress: the later sets come back too", r.join() === "12,11,10", r);
    r = JSON.parse(await h.ev(`JSON.stringify((() => { SIM({ rg: "6-10", second: true, done: 4, hist: [1, 2, 3].map(() => ({ sets: [[100, 10, 0], [100, 9, 0], [100, 8, 0]], other: "DB hammer curl", n: 4 })) }); const x = rows.at(-1); return setReps(x, coach(x)); })())`)); check("always after 4 sets, 10, 9, 8 each time: the later sets do not climb", r.join() === "10,9,8", r);
    for (const [name, want, got] of [
      ["20 kg x 4 of 4-6, the next lighter weight is 12% less: the same target, not 17.5 kg", "20x4", late0("4-6", 3, at(20, [4, 3, 2]))],
      ["10 reps late in a plan of 12-15, first today: the load did not fail", "20x12", late0("12-15", 0, at(20, [12, 11, 10]), at(20, [10, 9, 9], 3))],
      ["7 reps late in a plan of 8-12, as late today: the same target again, not 2.5 kg less", "20x7", late0("8-12", 2, at(20, [8, 7, 6]), at(20, [7, 6, 5], 2))],
      ["the later sets get less back than set 1: more reps first, not more load", "40x10", sim({ rg: "6-10", base: "1", rir: "1", hist: [{ sets: [8, 7, 7].map(v => [40, v, 1]), other: H, n: 6 }] })]]) { r = await got; check(name, r.load + "x" + r.reps === want, r); }
    // the thirteenth review: what the place does not explain
    r = await late0("6-10", 0, at(40, [8, 7, 6]), P8(at(37.5, [9, 8, 7], 3))); check("a lighter load after pain does not go back up, and the pain has no wrong date", r.load === 37.5 && r.reps === 9 && /^Pain last time/.test(r.why), r);
    r = await late0("8-12", 3, at(40, [9, 8, 7]), P8(at(40, [7, 6, 5], 4))); check("pain and reps under the range, late: less load", r.load < 40, r);
    r = await late0("5-8", 0, at(5, [4, 3, 2]), at(4, [10, 9, 8], 3)); check("a set under the range, then a lighter load with more reps: the better session counts", r.load === 4 && r.reps > 10, r);
    r = await h.ev(`(() => { SIM({ rg: "8-12", second: true, done: 4, hist: [${JSON.stringify(at(40, [6, 6, 5], 4))}] }); const x = rows.find(v => v.plain === "Machine curl" && !loggedSets(v)), k = settings.deloadW; settings.deloadW = [x.week]; const c = coach(x); settings.deloadW = k; return { load: c.load, reps: c.reps, why: c.why }; })()`); check("a deload week after 6 late reps in a plan of 8-12: less load", r.load < 40 && /^Deload/.test(r.why), r);
    r = await late0("10-15", 1, at(1, [31, 30, 29])); check("a step up that is too big late: the reps of last time, not the lowest of the range, and no text about more load", r.load === 1 && r.reps > 28 && !/↑ \+[\d.]+ kg/.test(r.why), r);
    await h.ev(`settings.mtop = { "Machine curl": 100 }`); r = [await late0("6-10", 0, at(100, [15, 14, 13], 6)), await late0("6-10", 0, at(100, [15, 14, 13]))]; await h.ev(`delete settings.mtop`);
    check("at the heaviest setting, 15 late, first today: more than 1 rep more, as the place explains", r[1].reps === 16 && r[0].reps > 16 && r[0].reps <= 18, r); }
  // the third review
  { const o = { rg: "6-10", second: true, base: "0", rir: "0", hist: [{ sets: [10, 9, 8].map(v => [100, v, 2]), other: H }] }, a = await sim(o), b = await sim({ ...o, second: false, hist: [{ sets: o.hist[0].sets }] });
    check("late last time and late today: the plain coach's answer, not a heavier load", a.load === b.load && a.reps === b.reps && !/first/.test(a.why), { a, b }); }
  r = await sim({ rg: "8-12", second: true, hist: [{ sets: S([8, 7], 100), f: { flag: "P4" } }] }); check("pain last time, late today: a lighter load, not reps far under the range", r.load <= 100 && r.reps >= 6, r);
  r = JSON.parse(await h.ev(`JSON.stringify((() => { const out = []; for (const how of ["left out", "after"]) { SIM({ rg: "6-10", second: true, done: 0, hist: [${JSON.stringify({ ...at100, other: "DB hammer curl", after: true })}] }); const p = rows[0], y = rows[1], x = rows[rows.length - 1]; rows.splice(0, 2, y, p); if (how === "left out") { y.s.forEach(z => { z.reps = ""; }); y.at = ""; } out.push(coach(x).reps); } return out; })())`));
  check("the lift above was left out, or done after this one, last time: the full target", r.join() === "8,8", r);
  // the fourth review: the words agree with the numbers
  await sim({ rg: "4-6", second: true, done: 2, base: "0", rir: "0", hist: [{ sets: S([7, 6, 5], 20) }] });
  r = JSON.parse(await h.ev(`(() => { const x = rows[rows.length - 1]; const c = coach(x); return JSON.stringify({ load: c.load, reps: c.reps, why: c.why }); })()`)); check("a big next step, late today: no '+1 rep' beside the same or fewer reps", r.reps <= 7 && !/^↑/.test(r.why) && /^Same load/.test(r.why), r);
  r = await sim({ rg: "8-12", second: true, hold: true, base: "0", rir: "0", hist: [{ sets: [10, 9, 8].map(v => [100, v, 2]) }] }); check("Hold progress, late today: the reason does not say the same reps", r.reps < 10 && !/same load and reps/.test(r.why), r);
  r = await sim({ rg: "5-8", second: true, hist: [{ sets: S([4, 4, 4], 60), f: { flag: "P4" } }] }); check("pain, a lighter load: the reason does not say hold", r.load < 60 && /^Pain last time · less load/.test(r.why), r);
  { const o = { rg: "8-12", base: "1", rir: "1", hist: [{ sets: S([8, 7, 6], 20) }] }, a = await sim(o); for (const n of [2, 3, 4]) { await sim({ ...o, second: true, done: n }); r = JSON.parse(await h.ev(`(() => { const x = rows[rows.length - 1]; const c = coach(x); return JSON.stringify({ load: c.load, reps: c.reps, why: c.why }); })()`));
    check(`a lighter load is due, ${n} sets before: not a heavier one than for the first place`, a.load < 20 && r.load <= a.load && r.reps <= a.reps, { a, r }); } }
  { const bad = JSON.parse(await h.ev(`JSON.stringify((() => { const out = [], R = (a, b) => a + (z = z * 16807 % 2147483647) % (b - a + 1); let z = 7; for (let i = 0; i < 300; i++) { const w = [20, 50, 100][R(0, 2)], a = R(4, 14), one = R(0, 1), o0 = R(0, 5) ? {} : { flag: "P4" }, o = { rg: ["4-6", "6-10", "8-12"][R(0, 2)], second: true, hold: R(0, 5) === 0, strict: ["careful", "std", "push"][R(0, 2)], base: "1", rir: "1", hist: [{ sets: [0, 1, 2].map(k => [w, Math.max(1, a - k), R(0, 2)]), f: o0, ...(one ? { other: "DB hammer curl", n: R(1, 2) } : {}) }] }, c = SIM(o), up = +(/^↑ \\+(\\d+) rep/.exec(c.why) || [])[1];
      if (up && c.reps <= a || /same load and reps/.test(c.why) && c.reps !== a && SIM({ ...o, second: false }).why !== c.why || /last time you did/.test(c.why) || /· hold/.test(c.why) && c.load < w) out.push([o, c]); } return out; })())`)); check("300 random lifts that come later than last time: the reason agrees with the reps and the place", !bad.length, { n: bad.length, first: bad.slice(0, 2) }); }
  check("an old gates.js, or a new one with an old app.js, does not stop the page", await h.ev(`(() => { const o = window.GN_ORDER({ libCred, loggedSets, atMs, dayRows, dnum, techOf, illSess, gapOf, holdOn, sessDate, sessionsOf, isDlRow, range, sLoad, repsOf, rirOf }), x = rows[rows.length - 1]; o.same(x, sessionsOf(x), y => capOf(y, 0, 0)); return o.drops(x).length === 5; })()`));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
