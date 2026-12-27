/* The "Next: rank" tip on a muscle's sheet in Progress stops at the machine's heaviest setting: more reps there, else another lift. */
const { open, check } = require("../lib.js");
const fill = (v, load) => { while (v.length < 47) v.push(""); v[7] = load; [0, 1].forEach(k => { v[8 + 2 * k] = "10"; v[9 + 2 * k] = "1"; v[29 + k] = load; }); };
const mut = D => { for (const [d, n, w0] of [["D1", "Pendulum squat", 60], ["D1", "Leg press (feet low)", 120]]) for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d && r[26] === n); if (r) fill(r, String(w0 + 2.5 * w)); } };
(async () => {
  const h = await open({ now: "2027-01-14T19:00:00", hash: "#progress", mut, settings: { std: "m", gender: "male", dob: "1996-06-01", ageOk: { band: "adult" }, goals: ["muscle"] } });
  const tip = tops => h.ev(`(() => { settings.mtop = ${JSON.stringify(tops)}; openMuscle("Quads"); const t = (document.querySelector("#muscle .nexttip") || {}).innerText || "", m = /: .*?\\s(.*) at ([\\d.]+) kg × (\\d+)/.exec(t.replace(/\\n/g, " ")); return { t, n: ["Pendulum squat", "Leg press"].find(n => t.includes(n)), w: m && +m[2], r: m && +m[3] }; })()`);
  const keys = await h.ev(`Object.fromEntries(strength(sWin).groups.find(g => g.g === "Quads").parts.map(p => [p.e.name, p.e.mkey]))`);
  const a = await tip({}), key = Object.values(keys).find(k => k.includes(a.n));
  check("no maximum: the tip names a lift, a weight and reps", a.w > 0 && a.r > 0 && key, [a, keys]);
  let b = await tip({ [key]: a.w }); check("maximum at the tip's weight: the same tip", b.t === a.t, b);
  b = await tip({ [key]: a.w - 5 }); check("maximum 5 kg lower: at most that weight, for more reps", b.n === a.n && b.w <= a.w - 5 && b.r > a.r && b.r <= 20, [a, b]);
  b = await tip({ [key]: 10 }); check("maximum far too low: never a weight on that machine over it", !b.t || b.n !== a.n, [a, b]);
  b = await tip(Object.fromEntries(Object.values(keys).map(k => [k, 10]))); check("every machine far too low: no tip, the sheet still opens", !b.t && await h.ev(`/Lifts that count/.test(document.querySelector("#muscle").innerText)`), b);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
