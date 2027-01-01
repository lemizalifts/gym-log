/* Attendance and Nudges Part 8 (21 Dec): the three live conflicts.
   1. The training run counts weeks on target, not sessions in a row: one open day ends at most that week, an ill day never,
      the week in progress never; under 2 nothing shows (lifetime sessions instead); under 18 or calm mode no run at all (4.1, N5).
   2. The Sunday review shows "N of M planned sessions done", never a missed count or the word "missed" (4.3).
   3. No badge for days in a row of weigh-ins; a lifetime count of check-ins shows instead (Fuel 25.15, 4.4). */
const { open, check, lines, until } = require("../lib.js");
// block week 1 starts Mon 14 Dec 2026; mark weeks as done, leaving out the [week, day] pairs in skip
const done = (weeks, skip = []) => D => { for (const v of D.log.filter(r => weeks.includes(+r[0]) && /^D[1-6]$/.test(r[1]) && !skip.some(([w, d]) => +r[0] === w && r[1] === d))) { while (v.length < 32) v.push(""); v[7] = "50"; v[8] = "10"; v[9] = "2"; v[29] = "50"; } };
const NOW = "2026-12-30T09:00:00";   // Wed of week 3: weeks 1 and 2 are over, week 3 is in progress
const txt = h => h.ev(`(document.querySelectorAll("#view .stl").forEach(d => { d.open = true; }), document.getElementById("view").innerText)`);   // US46: the phone folds Badges into a line
(async () => {
  // 1. weeks on target
  let h = await open({ now: NOW, token: true, mut: done([1, 2]) });
  let s = await h.ev(`streaks()`); check("weeks 1 and 2 done: 2 weeks on target; week 3 in progress does not end it", s.weeks === 2 && s.best === 2, s);
  await h.ev(`location.hash = "#progress"`); await until(h, 'document.querySelector("#view .ovcols")'); await h.page.waitForTimeout(700);
  let t = await txt(h); check("adult: Progress shows Weeks on target at 2", /Weeks on target/.test(t) && !/Session streak|Check-in streak/.test(t), t.slice(0, 300));
  await h.ev(`location.hash = "#today"`); await h.page.waitForTimeout(500); await h.browser.close();

  h = await open({ now: NOW, token: true, mut: done([1, 2], [[1, "D2"]]) });
  s = await h.ev(`streaks()`); check("one open day in week 1: only week 1 leaves the run (1, not 0)", s.weeks === 1, s);
  await h.ev(`location.hash = "#progress"`); await until(h, 'document.querySelector("#view .ovcols")'); await h.page.waitForTimeout(700);
  t = await txt(h); check("a run under 2 is quiet: lifetime Sessions shows, no zero run", !/Weeks on target/.test(t) && /Sessions/.test(t), t.slice(0, 300)); await h.browser.close();

  h = await open({ now: NOW, token: true, mut: done([1, 2], [[1, "D2"]]), settings: { illLog: [["2026-12-15", "2026-12-15"]] } });
  s = await h.ev(`streaks()`); check("an ill day leaves the target: the run stays 2", s.weeks === 2, s); await h.browser.close();

  h = await open({ now: NOW, token: true, mut: done([1, 2], [[1, "D2"]]), settings: { rvMiss: { "1|D2": "ill" } } });
  s = await h.ev(`streaks()`); check('"Not well" in the review leaves the target too', s.weeks === 2, s); await h.browser.close();

  h = await open({ now: NOW, token: true, mut: done([1, 2], [[2, "D5"]]) });
  s = await h.ev(`streaks()`); check("an open day last week ends the run; the best run is kept", s.weeks === 0 && s.best === 1, s); await h.browser.close();

  // under 18: no run counter anywhere
  h = await open({ now: NOW, token: true, mut: done([1, 2]), settings: { dob: "2011-03-01", ageOk: { band: "teen", guardian: true, at: "2026-12-18" } } });
  await h.page.waitForTimeout(400); t = await txt(h); check("teen: no weeks-on-target line on Today", !/weeks on target/i.test(t), t.slice(0, 200));
  await h.ev(`location.hash = "#progress"`); await until(h, 'document.querySelector("#view .ovcols")'); await h.page.waitForTimeout(700);
  t = await txt(h); const fam = await h.ev(`badges().some(b => b[0] === "Full weeks in a row")`);
  check("teen: no run on Progress, lifetime Sessions instead, no weeks-in-a-row badges", !/Weeks on target/.test(t) && /Sessions/.test(t) && !fam, { fam, t: t.slice(0, 200) });
  check("teen: no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // 3. check-ins: lifetime count, no streak badges, for adults too
  h = await open({ hash: "#progress", now: NOW, token: true, mut: done([1, 2]) }); await h.page.waitForTimeout(700);
  const r = await h.ev(`({ fam: badges().some(b => /check-in/i.test(b[0] + b[1])), t: (document.querySelectorAll("#view .stl").forEach(d => { d.open = true; }), document.getElementById("view").innerText) })`);
  check("adult: no check-in streak badges; Check-ins shows as a lifetime count", !r.fam && /Check-ins/.test(r.t) && !/Check-in streak/.test(r.t), { fam: r.fam });
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // 2. the Sunday review: done count, never "missed"
  h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: done([1, 2], [[2, "D3"]]) }); await h.page.waitForTimeout(900);
  await lines(h); const c5 = await h.ev(`(document.querySelector('[data-ri="5"]') || {}).innerText || ""`);
  check('RI5: "5 of 6 planned sessions done", the open day keeps its chips, no "missed"', /5 of 6 planned sessions done/.test(c5) && /Wed ·/.test(c5) && /Not well/.test(c5) && !/missed/i.test(c5), c5.slice(0, 200));
  const red = await h.ev(`[...document.querySelectorAll('[data-ri="5"] .riweek span')].some(e => getComputedStyle(e).color === getComputedStyle(document.documentElement).getPropertyValue("--red").trim())`);
  check("RI5: no red on the week strip", !red);
  await h.page.click('[data-ri="5"] [data-rimiss][data-v="busy"]'); await h.page.waitForTimeout(300);
  const chip = await h.ev(`(() => { const b = document.querySelector('[data-ri="5"] .richips button.on'), red = getComputedStyle(document.documentElement).getPropertyValue("--red").trim(), t = document.createElement("i"); t.style.color = red; document.body.append(t); const rc = getComputedStyle(t).color; t.remove(); return !!b && getComputedStyle(b).borderTopColor !== rc; })()`);
  check("RI5: a picked reason chip is not red", chip); await h.browser.close();

  // after the plan ends, an unfinished last week ends the run (it is no longer in progress)
  h = await open({ now: "2027-08-01T09:00:00", token: true, mut: done([1, 2, 3, 4, 5, 6, 7, 8]) });
  s = await h.ev(`streaks()`); check("plan over, week 9 not done: the run is 0, the best run 8 is kept", s.weeks === 0 && s.best === 8, s); await h.browser.close();
})();
