/* Rulebook H4, issue 570: the four steps at the heaviest weight a person has. The load and rep targets of steps 1 to 3 are as before. */
const { open, check } = require("../lib.js");
const EX = "Leg press (feet low)";
// one session a week at 100 kg from week 1, first set = r[i] reps
const mut = r => D => r.forEach((n, i) => { const v = D.log.find(q => q[0] === String(i + 1) && q[26] === EX); while (v.length < 34) v.push(""); v[7] = "100"; v[8] = String(n); v[9] = "0"; v[29] = "100"; });
const run = async (r, o = {}) => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: mut(r), settings: o.s });
  const out = await h.ev(`(() => { const x = rows.find(y => y.week === ${r.length + 1} && y.plain === "${EX}"); week = x.week; day = x.day; gapOf = () => 0; if (${o.top !== 0}) settings.mtop = { [mk(x)]: 100 }; ${o.alt ? `prog["${EX}"].alt2 = ${JSON.stringify(o.alt)};` : ""} const c = coach(x); return { load: c.load, reps: c.reps, t: c.t, why: c.why, top: !!c.top, hi: range(x.reps)[1] }; })()`);
  out.errs = h.errs.slice(0, 2); await h.browser.close(); return out; };
(async () => {
  const adult = { dob: "1990-06-01", exp: "3plus" }, S1 = n => `Heaviest weight · add reps, up to 30, to ${n} reps in reserve`;
  let a = await run([20], { s: adult }); check("step 1: add reps, to 0-1 in reserve", a.why === S1("0-1") && a.load === 100 && a.reps === 21 && a.t === 1, a);
  for (const [n, s] of [["age 65", { dob: "1961-06-01", exp: "3plus" }], ["new lifter", { dob: "1990-06-01", exp: "start" }], ["age 15", { dob: "2011-06-01", ageOk: { band: "teen", guardian: true } }]]) { a = await run([20], { s }); check(`step 1, ${n}: to 1-2 in reserve, same numbers`, a.why === S1("1-2") && a.load === 100 && a.reps === 21 && a.t === 1, a); }
  a = await run([15, 30], { s: adult }); check("step 2: slow reps, no rest at the top", /· 30 reps reached\. Lower over 3 seconds, lift over 3 seconds, and do not rest at the top$/.test(a.why) && a.reps === 30 && a.load === 100, a);
  a = await run([30, 30], { s: adult, alt: "Bulgarian split squat" }); check("step 3: one side at a time", /one leg or one arm at a time$/.test(a.why) && a.reps === a.hi && a.load === 100, a);
  a = await run([30, 30, 30], { s: adult, alt: "Bulgarian split squat" }); check("30 one-sided reps: still step 3", /one leg or one arm/.test(a.why), a);
  a = await run([30, 30, 31], { s: adult, alt: "Bulgarian split squat" }); check("step 4 at 31 one-sided reps: a harder version from the plan's swap list", /Move to a harder version: Bulgarian split squat$/.test(a.why) && a.load === 100 && a.top, a);
  a = await run([31, 31], { s: adult, alt: "Bulgarian split squat" }); check("31 reps on both legs is not step 4", /one leg or one arm/.test(a.why), a);
  a = await run([30, 30, 31], { s: adult }); check("no harder version in the list: stay on step 3", /one leg or one arm at a time$/.test(a.why), a);
  a = await run([20], { s: adult, top: 0 }); check("not at the heaviest weight: the normal coach", !a.top && a.load > 100 && !/Heaviest/.test(a.why), a);
  check("no page errors", !a.errs.length, a.errs);
})();
