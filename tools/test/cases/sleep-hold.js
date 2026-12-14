/* R6: a week of short sleep (or 2 weeks of stress above the own normal) holds load progression. */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
// week 1: leg press 100 kg x 15 at RIR 0 on every set, so the coach wants more load in week 2
const lift = D => { const v = D.log.find(r => r[0] === "1" && r[26] === "Leg press (feet low)"); while (v.length < 32) v.push(""); v[7] = "100"; [8, 10, 12].forEach(k => { v[k] = "15"; v[k + 1] = "0"; }); for (let k = 29; k < 32; k++) v[k] = "100"; };
const NOW = "2026-12-21T09:00:00";
const run = async daily => { const h = await open({ now: NOW, hash: "#train", token: true, mut: D => { lift(D); const I = 11; for (let k = 0; k <= I; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 60) row.push(""); daily(k, I, (c, v) => { row[ci(c)] = String(v); }); } } });
  const r = await h.ev(`(() => { const i = dailyIndexFor(today0()); const x = dayRows(week, day).find(y => y.plain === "Leg press (feet low)"); const c = coach(x); return { i, week, load: c.load, reps: c.reps, why: c.why, r6: !!c.r6, hold: r6Hold() }; })()`);
  await h.ev(`curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "Leg press (feet low)")); render()`); await h.page.waitForTimeout(300);
  r.card = await h.page.evaluate(() => [...document.querySelectorAll(".coach")].map(e => e.innerText).join(" | ")); r.errs = h.errs.slice(0, 3); await h.browser.close(); return r; };
(async () => {
  let a = await run((k, I, put) => put("AC", 7.5)); check("day index of the test date", a.i === 11, a.i);
  check("normal sleep: the coach adds load", a.load > 100 && !a.r6 && a.hold === "", a);
  // last night is 7.5 h, so the one-night effort cap (R1) is off and only the 7-day mean acts: (6 x 5.2 + 7.5) / 7 = 5.5
  a = await run((k, I, put) => put("AC", k === I ? 7.5 : k > I - 7 ? 5.2 : 7.5)); check("7-day sleep mean 5.5 h: load held at 100", a.load === 100 && a.r6 && /sleep averaged 5.5 h/.test(a.why), a);
  check("the card says why, in training words", /Hold the load · your sleep averaged 5.5 h over the last 7 nights/.test(a.card) && !a.errs.length, a.card.slice(0, 200));
  a = await run((k, I, put) => { if (k > I - 3) put("AC", k === I ? 7.5 : 5); }); check("only 3 nights logged: no hold", a.load > 100 && a.hold === "", a.hold);
  a = await run((k, I, put) => put("AC", k === I ? 7.5 : k > I - 7 ? 6.1 : 7.5)); check("mean 6.3 h: no hold", a.load > 100, a.hold);
  a = await run((k, I, put) => { put("AC", 7.5); put("BE", 2); }); check("steady stress: no hold", a.load > 100, a.hold);
  // stress clause, read from the rule itself on a later date (row 46 = 25 Jan 2027): baseline 2, then 14 days at 3.5
  const st = async f => { const h = await open({ now: "2027-01-25T09:00:00", hash: "#today", token: true, mut: D => { for (let k = 0; k <= 46; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 60) row.push(""); row[ci("AC")] = "7.5"; row[ci("BE")] = String(f(k)); } } }); const v = await h.ev("r6Hold()"); await h.browser.close(); return v; };
  check("stress 1.5 above the own normal for 2 weeks: hold", /stress has been above your normal for 2 weeks/.test(await st(k => k > 32 ? 3.5 : 2)));
  check("stress up for 1 week only: no hold", (await st(k => k > 39 ? 3.5 : 2)) === "");
  check("stress high but normal for this person: no hold", (await st(() => 4)) === "");
})();
