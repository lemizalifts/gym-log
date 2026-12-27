/* Kyle, 27 Dec: preacher curls came after hammer curls and gave fewer reps, and the coach read that as less strength.
   A weaker session that came after 2 or more other sets for the same muscle does not set the next target of a lift that comes first. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2027-01-08T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = o => {
    const E = { reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" }, P = "Machine curl", H = "DB hammer curl", day = [21, 28, 35];
    for (const n of [P, H, "Leg extension"]) if (!D.lib.some(v => v && v[0] === n)) { const v = [n]; libCredSet(v, CAT.find(c => c.name === n)?.cred || MUSC.map((_, k) => k === 2 ? 1 : 0)); D.lib.push(v); }
    let r = 900; const mk = (n, week, sets, at, f = {}) => ({ added: true, orig: n, r: r++, week, day: "D2", name: n, plain: n, sets: 3, reps: "10-15", rir: "0-1", last: "", load: sets.length ? String(sets[0][0]) : "", flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", lpd: "", at,
      s: Array.from({ length: 5 }, (_, k) => sets[k] ? { ...E, load: String(sets[k][0]), reps: String(sets[k][1]), rir: String(sets[k][2]) } : { ...E }), ...f });
    const T = (w, hh) => isoDay(new Date(start.getTime() + ((w - 1) * 7 + dayOff("D2", w)) * 864e5 + 432e5)) + "T" + hh; rows = [];
    o.hist.forEach((z, i) => { rows.push(mk(P, i + 1, z.sets, z.at === "" ? "" : T(i + 1, "17:30"), z.f)); if (z.other) rows.push(mk(z.other, i + 1, Array.from({ length: z.n || 3 }, () => [15, 10, 0]), z.at === "" ? "" : T(i + 1, z.after ? "17:50" : "17:10"))); });
    const w = o.hist.length + 1, x = mk(P, w, [], ""), y = mk(H, w, o.done ? [[15, 10, 0], [15, 9, 0], [15, 8, 0]] : [], o.done ? T(w, "17:10") : ""); rows.push(...(o.second ? [y, x] : [x, y]));
    settings.ill = o.ill || null; settings.hold = o.hold ? "2026-12-20" : ""; biasCache = null; r3Memo = null; gapMemo = null; const c = coach(x); return { load: c.load, reps: c.reps, why: c.why, ahead: rows.filter(v => v.plain === P).map(v => typeof aheadN === "function" ? aheadN(v) : 0) }; }`);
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
  const old = async o => { await h.ev(`window._so = sameOrder; sameOrder = (x, ss) => { x._late = null; return ss; }`); const v = await sim(o); await h.ev(`sameOrder = window._so`); return v; };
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
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
