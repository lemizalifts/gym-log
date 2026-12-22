/* Code against the books, recovery rules (22 Dec 2026).
   1. Recovery 24.3 R8 and Fuel 25.13: the HRV / resting heart rate flag is for wearable users only. A person who picked
      "None" keeps old or imported numbers in the sheet; they must not shorten a session or support a deload.
   2. Recovery 23.7 rule 2: no maintenance-week suggestion within 21 days after a maintenance week ended, and no repeat
      for 21 days after a Skip unless a third item becomes true. */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const fill = (D, n, f) => { for (let k = 0; k <= n; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 63) row.push(""); f(k, (c, v) => { row[ci(c)] = String(v); }); } };
(async () => {
  /* ---- 1. wearable gate, 25 Jan 2027 = Daily index 46: HRV down and resting heart rate up from index 26, Readiness 2 today ---- */
  const gate = async src => { const h = await open({ now: "2027-01-25T09:00:00", hash: "#today", token: true, settings: { source: src, sheetMode: "own" },
      mut: D => fill(D, 46, (k, put) => { put("AC", 7.5); put("BE", 2); put("U", k >= 26 ? 40 : 60 + (k % 3)); put("V", k >= 26 ? 62 : 52 + (k % 2)); put("AZ", k === 46 ? 2 : 4); }) });
    if (src === "None") await h.ev(`(sourceSet("None"), render(), 1)`); await h.page.waitForTimeout(300);
    const r = await h.ev(`(() => { const i = dailyIndexFor(today0()), r = recRules(i); return { i, has: hasWearable(), auto: !!r.auto, lpd: !!r.lpd, cap: !!r.cap, why: r.why, sup: r7Support(i), flag: autoFlag(i) }; })()`);
    r.page = await h.page.evaluate(() => (document.querySelector("#view").innerText.match(/[^.\n]*(wearable|HRV|resting heart rate)[^.\n]*/gi) || []).join(" | ")); r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
  let a = await gate("Whoop");
  check("wearable user: the flag is a second signal beside Readiness 2 (short session) and supports a deload after 14 days", a.i === 46 && a.has && a.auto && a.lpd && a.sup === 14, a);
  a = await gate("None");
  check("no wearable: stored HRV and resting heart rate never raise the flag", !a.has && !a.flag && !a.auto, a);
  check("no wearable: Readiness 2 alone caps effort and does not shorten the session", a.cap && !a.lpd && !/wearable/.test(a.why.join()), a.why);
  check("no wearable: stored numbers give no deload support", a.sup === 0, a.sup);
  check("no wearable: Today names no wearable, HRV or resting heart rate", a.page === "" && !a.errs.length, a.page || a.errs);

  /* ---- 2. maintenance week, review of week 5 on Sun 17 Jan 2027 (Daily index 38): hunger up and readiness down from index 18 ---- */
  const two = D => { for (const n of ["Leg press (feet low)", "Pendulum squat"]) [[2, 12], [3, 11], [4, 10], [5, 8]].forEach(([w, r]) => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 32) v.push(""); v[7] = "100"; v[8] = String(r); v[9] = "1"; v[29] = "100"; }); };
  const mw = async (s, lifts) => { const h = await open({ now: "2027-01-17T10:00:00", hash: "#progress/review", token: true, settings: Object.assign({ goals: ["fatloss"] }, s),
      mut: D => { if (lifts) two(D); fill(D, 38, (k, put) => { put("AZ", k >= 18 ? 2 : 4); put("AC", 7.5); put("J", (90 - k * 0.05).toFixed(2)); put("BL", k >= 18 ? 4 : 2); }); } });
    const m = await h.ev(`maintSug(5)`), txt = await h.page.evaluate(() => (document.querySelector("#rvmaint") || { innerText: "" }).innerText.replace(/\s+/g, " ")); return { m, txt, h }; };
  a = await mw({}); check("hunger up and readiness down for 2 weeks: maintenance week suggested", !!a.m && a.m.hunger && a.m.ready && /maintenance calories is suggested/.test(a.txt), a.m);
  await a.h.page.evaluate(() => document.querySelector('[data-rec="mwno"]').click()); await a.h.page.waitForTimeout(200);
  const sk = await a.h.ev(`({ d: settings.maintSkip, n: settings.maintSkipN })`); check("Skip keeps the day and the number of items that were true", sk.d === "2027-01-17" && sk.n === 2, sk); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-31", maintSkipN: 2 }); check("skipped 17 days ago, the same 2 items: no repeat inside 21 days", a.m === null && a.txt === "", a.m); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-31" }); check("skipped 17 days ago by an older app (no item count kept): no repeat inside 21 days", a.m === null, a.m); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-31", maintSkipN: 2 }, true); check("skipped 17 days ago with 2 items, now all 3 are true: suggested again", !!a.m && a.m.hunger && a.m.ready && a.m.perf, a.m); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-31" }, true); check("skipped by an older app, all 3 true now: still no repeat inside 21 days", a.m === null, a.m); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-27", maintSkipN: 2 }); check("skipped 21 days ago: day 21 is still inside the wait", a.m === null, a.m); await a.h.browser.close();
  a = await mw({ maintSkip: "2026-12-26", maintSkipN: 2 }); check("skipped 22 days ago: suggested again", !!a.m, a.m); await a.h.browser.close();
  a = await mw({ maintWk: { from: "2026-12-25", to: "2026-12-31" } }); check("a maintenance week ended 17 days ago: no new suggestion inside 21 days", a.m === null, a.m); await a.h.browser.close();
  a = await mw({ maintWk: { from: "2026-12-20", to: "2026-12-26" } }); check("a maintenance week ended 22 days ago: suggested again", !!a.m, a.m); await a.h.browser.close();
})();
