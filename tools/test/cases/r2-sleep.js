/* Rule R2 after the Recovery audit (Part 26, 22 Dec; Kyle MR48 Yes): sleep alone never gives the short session.
   2 short nights or 1 night under 4 h = the R1 effort cap with the main lift first; low readiness + a short night = short session. */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const NOW = "2027-01-25T09:00:00", I = 46;   // Mon 25 Jan 2027 is row 46 of the Daily tab in the seed
const fill = spec => D => { for (let k = 0; k <= I; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 60) row.push(""); for (const [col, f] of Object.entries(spec)) { const v = f(k); if (v != null) row[ci(col)] = String(v); } } };
const norm = k => k < I ? (k % 2 ? 4 : 5) : null;
const rules = async spec => { const h = await open({ now: NOW, hash: "#today", token: true, mut: fill(spec) }); const r = await h.ev(`(() => { const r = recRules(dailyIndexFor(today0())); return { lpd: r.lpd, cap: r.cap, why: r.why }; })()`); const txt = await h.page.evaluate(() => document.querySelector("#view").innerText); const errs = h.errs.slice(0, 3); await h.browser.close(); return Object.assign(r, { txt, errs }); };
(async () => {
  let a = await rules({ AZ: k => k === I ? 4 : norm(k), AC: k => k >= I - 1 ? 5.5 : 7.5 });
  check("2 short nights, readiness 4: effort cap, full session, main lift first", a.cap && !a.lpd && /2 short nights/.test(a.why.join()) && / first\./.test(a.txt) && !/Short session today/.test(a.txt), [a.why, a.errs]);
  a = await rules({ AZ: k => k === I ? 4 : norm(k), AC: k => k === I ? 3.5 : 7.5 });
  check("one night under 4 h, readiness 4: effort cap, no short session", a.cap && !a.lpd && /under 4 h sleep/.test(a.why.join()) && / first\./.test(a.txt), [a.why, a.errs]);
  a = await rules({ AC: k => k === I ? 3.5 : 7.5 });
  check("one night under 4 h, no check-in: effort cap only", a.cap && !a.lpd, a.why);
  a = await rules({ AZ: k => k === I ? 2 : norm(k), AC: k => k === I ? 5.5 : 7.5 });
  check("readiness 2 + short night: short session stays", a.lpd && /Short session today/.test(a.txt), a.why);
  a = await rules({ AZ: k => k === I ? 2 : norm(k), AC: () => 7.5 });
  check("readiness 2, good sleep: cap with no main-lift line", a.cap && !a.lpd && !/ first\./.test(a.txt), a.why);
  { const h = await open({ now: NOW, hash: "#today", token: true, mut: fill({ AZ: k => k === I ? 4 : norm(k), AC: k => k >= I - 1 ? 5.5 : 7.5 }) });
    const before = await h.ev(`(() => { const p = planFor(today0()); return mainFirst(p.week, p.code); })()`);
    const after = await h.ev(`(() => { const p = planFor(today0()); const x = dayRows(p.week, p.code)[0]; x.s[0].reps = "5"; x.s[0].w = "60"; return mainFirst(p.week, p.code); })()`);
    await h.browser.close();
    check("main-lift line names a lift before the session, and goes once a set is logged", /^ Do .+ first\.$/.test(before) && after === "", [before, after]); }
  check("no page errors", !a.errs.length, a.errs);
})();
