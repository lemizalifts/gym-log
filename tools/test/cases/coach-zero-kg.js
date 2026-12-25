/* 25 Dec: a set at 0 kg with 2+ reps left before a set to failure made the coach's RIR correction NaN. It is shared by all lifts,
   so every lift lost its target. And "match last time" was shown while set 1 went from 8 to 10. */
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#today" });
  await h.ev(`window.SIM = (list) => {
    Object.assign(settings, { dob: "", age: 30, exp: "3plus" }); let r = 1000;
    const mk = (o, week, s) => ({ added: false, orig: o.n, r: r++, week, day: "D1", name: o.n, plain: o.n, sets: 3, reps: o.rg || "8-12", rir: String(o.t || 0), last: "", load: s ? String(o.w[0] ?? o.w) : "", flag: "", notes: "", vs: "", hard: "", vr: "", ex: "", at: "", lpd: "",
      s: Array.from({ length: 5 }, (_, k) => ({ reps: s && s[k] ? String(s[k][0]) : "", rir: s && s[k] ? String(s[k][1]) : "", load: s && s[k] ? String(o.w[k] ?? o.w) : "", split: "", part: "", side: "", v: "" })) });
    const old = list.map(o => mk(o, 1, o.s)), now = list.map(o => mk(o, 2, null)); rows = [...old, ...now]; biasCache = null; gapMemo = null;
    return { bias: rirBias().bias, out: now.map(x => { const c = coach(x); return { none: !!c.none, load: c.load, reps: c.reps, why: c.why }; }) }; }`);
  const sim = l => h.ev(`JSON.stringify(SIM(${JSON.stringify(l)}))`).then(JSON.parse);
  const pull = { n: "Pull-up", w: 0, s: [[8, 2], [8, 1], [8, 0]] }, squat = { n: "Pendulum squat", w: 160, s: [[9, 2], [9, 2], [9, 1]] };
  let r = await sim([pull]); check("pull-up at 0 kg, 8, 8, 8: a target", !r.out[0].none && r.out[0].load === 0 && r.out[0].reps >= 8, r);
  const alone = await sim([squat]); r = await sim([pull, squat]);
  check("that pull-up session does not change another lift", JSON.stringify(r.out[1]) === JSON.stringify(alone.out[0]) && !r.out[1].none, { alone, r });
  r = await sim([{ ...pull, w: [0, 0, 10] }]); check("0 kg first, then 10 kg to failure: the correction stays 0", r.bias === 0 && !r.out[0].none, r);
  r = await sim([{ ...pull, w: [10, 10, 0] }]); check("10 kg first, then 0 kg to failure: the same", r.bias === 0 && !r.out[0].none, r);
  r = await sim([{ n: "Pendulum squat", w: 160, s: [[8, 3], [8, 2], [12, 0]] }]); check("a loaded lift still teaches the correction", r.bias > 0, r);
  r = await sim([{ n: "Pendulum squat", w: 160, t: 2, s: [[8, 0], [10, 0], [10, 0]] }]); check("8, 10, 10 and a target of 10: the reason does not say match last time", r.out[0].reps === 10 && /first set at this load was low/.test(r.out[0].why), r);
  r = await sim([{ n: "Pendulum squat", w: 160, t: 2, s: [[10, 2], [9, 1], [8, 0]] }]); check("a real match still says so", /^Hold · match last time/.test(r.out[0].why), r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
