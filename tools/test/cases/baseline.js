/* The shared baseline function (Recovery 24.2) and its two uses in the readiness rules (R1 clause, R2 autonomic signal). */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
// Mon 25 Jan 2027 is row 46 of the Daily tab in the seed (dailyIndexFor(today0()))
const NOW = "2027-01-25T09:00:00", I = 46;
const fill = spec => D => { for (let k = 0; k <= I; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 60) row.push(""); for (const [col, f] of Object.entries(spec)) { const v = f(k); if (v != null) row[ci(col)] = String(v); } } };
const rules = async spec => { const h = await open({ now: NOW, hash: "#today", token: true, mut: fill(spec) }); const r = await h.ev(`(() => { const i = dailyIndexFor(today0()); const r = recRules(i); return { i, lpd: r.lpd, cap: r.cap, why: r.why, auto: r.auto, underR: r.underR, building: !!r.building }; })()`); const errs = h.errs.slice(0, 3); const txt = await h.page.evaluate(() => document.querySelector("#view").innerText); await h.browser.close(); return Object.assign(r, { errs, txt }); };
(async () => {
  const h = await open({ now: NOW, hash: "#today", token: true });
  const bs = (arr, opt) => h.ev(`baseStat(42, k => (${JSON.stringify(arr)})[k] ?? null, ${JSON.stringify(opt)})`);
  const O = { floor: 0.5, need: 10, bad: -1 }, mk = f => Array.from({ length: 43 }, (_, k) => f(k));
  let r = await bs(mk(k => k >= 30 && k <= 34 ? 4 : null), O); check("under 10 values: no baseline", !r.ready && r.n === 5, r);
  r = await bs(mk(() => 4), O); check("steady 4: centre 4, spread = the floor, no flag", r.ready && r.centre === 4 && r.sd === 0.5 && r.cur === 4 && !r.flag, r);
  r = await bs(mk(k => k > 35 ? 3.5 : 4), O); check("7-day mean 0.5 under, floor 0.5: z = -1, flag", r.flag && Math.abs(r.z + 1) < 1e-9, r);
  r = await bs(mk(k => k > 35 ? 3.8 : 4), O); check("7-day mean 0.2 under: no flag", !r.flag, r);
  r = await bs(mk(k => k > 35 ? 5 : 4), O); check("better than normal never flags", !r.flag && r.z > 0, r);
  r = await bs(mk(k => k === 20 ? 40 : k % 2 ? 4 : 5), O); check("a value beyond 3.5 robust SD is left out (median 4, it is 4.5 with the value kept)", r.centre === 4 && r.n === 27, r);
  r = await bs(mk(k => k >= 12 && k <= 26 ? null : 4), O); check("a 14-day gap restarts the baseline", !r.ready && r.n === 8, r);
  r = await bs(mk(k => k > 39 ? 2 : k > 35 ? null : 4), O); check("under 4 valid days this week: no current value, no flag", r.ready && r.cur === null && !r.flag, r);
  r = await bs(mk(k => k > 35 ? 62 : 60), { floor: 2, need: 14, bad: 1 }); check("resting heart rate up 2 with floor 2: flag", r.flag, r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  const norm = k => k < I ? (k % 2 ? 4 : 5) : null;   // readiness 4 / 5 on every earlier day: normal = 4.5
  let a = await rules({ AZ: k => k === I ? 3 : norm(k), AC: () => 7.5 });
  check("R1: readiness 3 against a normal of 4.5 caps effort, no short session", a.cap && !a.lpd && a.underR && /your normal is 4.5/.test(a.why.join()), a.why);
  check("Today says train as planned with the cap", /Train as planned \(readiness 3, your normal is 4.5\)/.test(a.txt) && !a.errs.length, a.errs);
  a = await rules({ AZ: k => k === I ? 4 : norm(k), AC: () => 7.5 }); check("readiness 4 against 4.5: normal day", !a.cap && !a.lpd && /Train as planned today/.test(a.txt), a.why);
  a = await rules({ AZ: k => k === I ? 2 : norm(k), AC: () => 7.5 }); check("readiness 2 keeps its own wording", a.cap && !a.lpd && !a.underR && a.why.join() === "readiness 2", a.why);
  a = await rules({ AZ: k => k >= I - 3 ? 3 : null, AC: () => 7.5 }); check("too little history: no baseline clause, says building", !a.cap && a.building && /baseline needs about 3 weeks/.test(a.txt), a.txt.slice(0, 120));
  const hrv = k => k > I - 7 ? 45 : 60;
  a = await rules({ AZ: k => k === I ? 2 : norm(k), AC: () => 7.5, U: hrv }); check("R2: low readiness + autonomic flag = short session", a.lpd && a.auto && /7-day trend/.test(a.why.join()), a.why);
  a = await rules({ AZ: k => k === I ? 4 : norm(k), AC: () => 7.5, U: hrv }); check("autonomic flag alone changes nothing", !a.lpd && !a.cap, a.why);
  a = await rules({ AZ: k => k >= I - 2 ? 2 : norm(k), AC: () => 7.5, U: hrv }); check("at most 2 wearable-led short days in 7: third day is the cap only", !a.lpd && a.cap && !a.auto, a.why);
  a = await rules({ AZ: k => k === I ? 2 : norm(k), AC: () => 7.5, V: k => k > I - 7 ? 58 : 52 }); check("resting heart rate up also counts", a.lpd && a.auto, a.why);
})();
