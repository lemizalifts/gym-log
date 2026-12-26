/* Rulebook P6 (PZ7): a planned deload week only for a trained lifter in a block of 8 weeks or more. A new lifter and a short block get none,
   and the Sunday review does not call week 9 a deload when the plan has none there. */
const { open, check } = require("../lib.js");
const { fakeSheet } = require("../year/sheet.js"), { FRIEND } = require("../year/run.js");
const START = "2026-12-14", AVG = "const avg = w => { const s = p.weeks[w - 1].sessions.flatMap(s => s.ex); return s.reduce((a, x) => a + x.sets, 0) / s.length; }";
const start = (extra = {}, now = START) => open({ now: now + "T09:00:00", token: true, settings: Object.assign({}, FRIEND, { wdays: [0, 2, 4], days: 3, exp: "1to3", goals: ["muscle"] }, extra), hash: "#plan/build" });
(async () => {
  let h = await start(); await h.page.waitForTimeout(700);
  const plan = (exp, weeks, more = "") => h.ev(`(() => { const p = pbBuild(Object.assign(pbDefaults(), { days: 3, mins: 60, exp: "${exp}", weeks: ${weeks} })); ${more} ${AVG}; const l = p.weeks[${weeks} - 1], x = l.sessions[0].ex;
    return { n: p.weeks.length, dl: p.weeks.filter(w => w.deload).map(w => w.w).join(), last: avg(${weeks}), before: avg(${weeks} - 1), first: avg(1), peak: x.map(v => v.sets).join() === p.ses[0].ex.map(v => v.peak).join(), rir: x.map(v => v.rir).join() }; })()`);
  for (const w of [6, 8, 9, 12]) { const r = await plan("new", w);
    check(`new lifter, ${w} weeks: no deload week, the last week has the peak sets and normal effort`, r.n === w && r.dl === "" && r.last >= r.before && r.last > r.first && r.peak && !/3-4/.test(r.rir), r); }
  for (const e of ["int", "adv"]) { const s = await plan(e, 6); check(`${e}, 6 weeks: no deload week`, s.dl === "" && s.peak && !/3-4/.test(s.rir), s);
    for (const w of [8, 9, 12]) { const r = await plan(e, w); check(`${e}, ${w} weeks: the last week is a deload, as before`, r.dl === String(w) && r.last <= r.before * 0.75 && /^3-4(,3-4)*$/.test(r.rir), r); } }
  const t = async (exp, weeks) => { await h.ev(`(() => { pb = { o: Object.assign(pbDefaults(), { days: 3, exp: "${exp}", weeks: ${weeks} }), plan: null }; render(); document.querySelector("#view .pbgo").click(); })()`); await h.page.waitForSelector("#view .pbvol"); return h.page.evaluate(() => document.querySelector("#view").innerText); };
  const pa = await t("new", 12), pb1 = await t("int", 12);   // phone
  check("Build page on the phone: only the trained lifter's plan names a deload", /Week 1 → peak\./.test(pa) && !/→ deload/.test(pa) && /Week 1 → peak → deload\./.test(pb1));
  await h.page.evaluate(() => document.documentElement.classList.add("dsk"));   // PC
  const a = await t("new", 12), b = await t("int", 12);
  check("Build page, new lifter: the plan names no deload", !/deload included|and a deload|→ deload/i.test(a) && /Week 1 → peak\./.test(a), a.match(/.{30}deload.{20}/i));
  check("Build page, trained lifter: the deload is named as before", /weeks, deload included/i.test(b) && /Week 1 → peak → deload\./.test(b));
  for (const tpl of [["str4", "a ready plan"]]) { const r = await h.ev(`(() => { pb = { o: Object.assign(pbDefaults(), { exp: "new", weeks: 8, tpl: "str", days: 4 }), plan: null }; const p = ptApi.fix(pbBuild(pb.o)); return p.weeks.filter(w => w.deload).length; })()`); check(`${tpl[1]} follows the same rule`, r === 0, r); }
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the plan in the sheet and the Sunday review
  const TEEN = { dob: "2011-06-01", ageOk: { band: "teen", guardian: true } }, HOLD = /^HOLD \(back to your normal sets/;
  for (const [exp, dl, wks, now, set, n] of [["new", "", 9, "2026-12-28"], ["int", "9", 9, "2026-12-28"], ["new", "", 9, START, {}, "a block started before 25 Dec, no deload in it"], ["int", "12", 12, "2026-12-28", {}, "12 weeks, deload in week 12"], ["new", "12", 12, "2026-12-28", TEEN, "age 15, 12 weeks"]]) {
    h = await start(set, now); await fakeSheet(h);
    const r = await h.ev(`(async () => { await writePlan(pbBuild(Object.assign(pbDefaults(), { days: 3, exp: "${exp}", mins: 60, weeks: ${wks} }))); start = new Date("${now}T00:00:00"); render();
      const [, sug, dec] = reviewGroups()[0], s = RV_SLOTS[0], r9 = [], put = (w, c, v) => { const row = D.review[w] = D.review[w] || []; while (row.length <= colIdx(c)) row.push(""); row[colIdx(c)] = v; };
      const base = () => { put(9, sug, "Deload week"); put(9, s.idx, "200"); put(9, s.vs, "3%"); put(9, s.vs2, "4%"); put(9, "W", "1"); put(9, "R", "2"); };
      const say = () => String(sugOf(9, 0)); let out = {}; try { await rsLoad(); const real = rsApi.sug; base(); rsApi.sug = () => "ADD"; out.add = say(); rsApi.sug = () => "HOLD"; out.hold = say(); rsApi.sug = real; put(9, "W", "7"); out.cut = say(); base(); out.none = say(); } catch (e) { out.err = String(e); }
      return { mw: maxWeek(), dl: [...Array(${wks})].map((_, k) => k + 1).filter(w => isDl(w)).join(), ...out }; })()`);
    if (n) { check(`${n}: the review of week 9 stays as it was, HOLD`, r.mw === wks && r.dl === dl && HOLD.test(r.add) && !h.errs.length, [r, h.errs.slice(0, 3)]); await h.browser.close(); continue; }
    check(`${exp}, 9 weeks in the sheet: deload week = ${dl || "none"}`, r.mw === 9 && r.dl === dl, r);
    if (exp === "new") check("review of week 9 with no deload: add, hold, cut and no numbers, as in other weeks", r.add === "ADD" && r.hold === "HOLD" && r.cut === "CUT" && r.none === "HOLD (not enough evidence)", r);
    else check("review of a real deload week 9 stays HOLD", HOLD.test(r.add) && r.cut === "CUT", r);
    check(`${exp}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // ages 13 to 17 keep their plan
  h = await start(TEEN); await h.page.waitForTimeout(700);
  for (const w of [6, 12]) { const r = await plan("new", w); check(`age 15, ${w} weeks: unchanged, the last week is a deload`, r.dl === String(w), r); }
  await h.browser.close();
})();
