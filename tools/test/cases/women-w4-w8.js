/* W4 big load steps and W8 Hold progress (Women's Strength Training 2026, Part 7.1 and its tests 1 to 4).
   W4: a load step over 10% of the working load waits for reps above the top of the range (up to 4 more); every step up
   shows as a percent; a pin or plate machine offers Machine setup for smaller steps.
   W8: one switch in Plan for everyone, no reason asked; while on no target goes up, no failure set, no ADD sets, no calorie
   deficit, and held days leave the weekly target so the run does not break; after it the R12 gap rule fires. */
const { open, check } = require("../lib.js");
const fs = require("fs"), path = require("path");
const NAME = "Leg press (feet low)";
// week 1 D1: 3 sets of `reps` at RIR `rir` on `w` kg, range 8-10; week 2 is the session the coach plans
const put = (w, reps, rir) => D => { D.log.filter(r => r[26] === NAME && (r[0] === "1" || r[0] === "2")).forEach(v => { while (v.length < 32) v.push("");
  v[4] = "8-10"; if (v[0] === "1") { v[7] = String(w); [8, 10, 12].forEach(k => { v[k] = String(reps); v[k + 1] = String(rir); }); for (let k = 29; k < 32; k++) v[k] = String(w); } }); };
const go = (w, reps, rir, settings = {}, vp) => open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, vp, settings: { gymSkip: "2099-01-01", weight: "80", ...settings }, mut: put(w, reps, rir) });
const X = `rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(NAME)})`;
const C = `(() => { const x = ${X}; const c = coach(x); return { load: c.load, reps: c.reps, why: c.why, big: c.big || 0, hold: !!c.hold }; })()`;
const BAD = /period|cycle phase|pregnan|postpartum|contracep|ovulat|midwife|\bGP\b/i;
(async () => {
  // ---- W4 (book test 2): 30 kg with a 2.5 kg step is 8%: shown as a percent; under the 10% line, so the load goes up
  let h = await go(30, 10, 1), a = await h.ev(C);
  check("W4: 30 kg, 2.5 kg step: the step shows as 8.3%", a.load === 32.5 && /\+2\.5 kg \(8\.3%\)/.test(a.why), a);
  check("W4: 8.3% is under the 10% line, so no reps-first hold", !a.big, a);
  // W1 (book test 1) on these rules: the same log gives the same coach line for every gender
  const g = []; for (const s of ["female", "male", "nb", ""]) { await h.ev(`settings.gender = ${JSON.stringify(s)}`); g.push(JSON.stringify(await h.ev(C))); }
  check("W1: female, male, non-binary and unset get the same coach output", new Set(g).size === 1, g);
  check("no page errors (W4 8%)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // ---- W4: 20 kg with a 2.5 kg step is 12.5% (shown to one decimal): reps above the range top first (10 + 4 = 14)
  h = await go(20, 10, 1); a = await h.ev(C);
  check("W4: 12.5% step: the load holds and the reps go past the range top", a.load === 20 && a.reps === 11 && a.big === 12.5, a);
  check("W4: the line names the step as a percent and the rep goal", /\+2\.5 kg, is 12\.5%: reach 14 reps first/.test(a.why), a.why);
  await h.browser.close();
  h = await go(20, 14, 0); a = await h.ev(C);
  check("W4: 14 reps reached: the load goes up and shows 12.5%", a.load === 22.5 && /\+2\.5 kg \(12\.5%\)/.test(a.why), a); await h.browser.close();
  // review: 24 kg with a 2.5 kg step is 10.4%: over the line, so it waits, and the text says 10.4% (not "10%")
  h = await go(24, 10, 1); a = await h.ev(C);
  check("W4: 10.4% step: the load holds and the line says 10.4%", a.load === 24 && a.big === 10.4 && /\+2\.5 kg, is 10\.4%: reach 14 reps first/.test(a.why), a);
  await h.browser.close();
  // review: last load 0 kg (bodyweight, no added kg): no percent and no reps-first hold
  h = await go(0, 10, 2); a = await h.ev(C);
  check("W4: from 0 kg there is no percent and no big-step hold", !a.big && !/%/.test(a.why || ""), a);
  check("no page errors (W4 0 kg)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  // pin stack with 4 kg pins on a 30 kg setting = 13%: the card offers Machine setup for smaller steps
  h = await go(30, 10, 2);
  await h.ev(`(() => { const x = ${X}; saveMach(mk(x), { 10: "pin", 9: "kg", 3: "4" }); week = 2; day = x.day; curEx = slideIx(dayRows(week, day), x); render(); })()`); await h.page.waitForTimeout(250);
  a = await h.ev(C); const line = await h.page.evaluate(n => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.innerText.includes(n.split(" (")[0])); return c ? c.querySelector(".coach").innerText : ""; }, NAME);
  check("W4: 4 kg pins on 30 kg: reps-first hold at 13.3%", a.load === 30 && a.big === 13.3, a);
  check("W4: the card offers smaller steps in Machine setup", /Smaller plates or pin steps/.test(line) && /Machine setup/.test(line), line);
  check("no page errors (W4 pin)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // ---- W8 on: same 30 kg log that would go up to 32.5 kg
  h = await go(30, 10, 1, { hold: "2026-12-20", goals: ["fatloss"], height: "170", gender: "female" }); a = await h.ev(C);
  check("W8: Hold on: the load and reps do not go up", a.load === 30 && a.reps <= 10 && a.hold && /Hold progress is on/.test(a.why), a);
  a = await h.ev(`(() => { const x = ${X}; x.s[0].load = "30"; x.s[0].reps = "16"; x.s[0].rir = "4"; liveCalibrate(x, 0); const b = x._bump; x.s[0].reps = ""; x.s[0].rir = ""; x.week = 5; const f = failDue(x); x.week = 2; return { b, f }; })()`);
  check("W8: no 'stronger than the plan' bump in the session", !a.b || !a.b.up, a);
  check("W8: no failure set is offered", a.f === false, a);
  a = await h.ev(`(() => { const n = nutriPlan(); settings.hold = ""; const m = nutriPlan(); settings.hold = "2026-12-20"; return { on: n && [n.adj, n.kcal, n.hold], off: m && [m.adj, m.kcal] }; })()`);
  check("W8: no calorie deficit while on (Lose fat goal is 15% under when off)", a.on && a.on[0] === 0 && a.on[2] && a.off && a.off[0] < 0 && a.on[1] > a.off[1], a);
  // review: Hold removes only the goal deficit; the person's own +/- calorie changes still count, as the Me text says
  a = await h.ev(`(() => { settings.kcalAdj = 200; const n = nutriPlan(); settings.kcalAdj = 0; const m = nutriPlan(); return [n.kcal, m.kcal, n.adj]; })()`);
  check("W8: own calorie changes (+200 kcal) still count while on", a[2] === 0 && a[0] - a[1] >= 190 && a[0] - a[1] <= 210, a);
  a = await h.ev(`(() => { week = 2; day = ${X}.day; applyMode(); return dayRows(2, day).map(x => x.rir).filter(r => /F/.test(r) || rirT(r) < 1); })()`);
  check("W8: no set is planned to failure while on", !a.length, a);
  // every lift in the plan: no target above last time
  a = await h.ev(`rows.filter(x => x.week === 2 && prevDone(x)).map(x => { const c = coach(x), p = prevDone(x); return c.none || c.load == null || assistK(x) || c.load <= num(p.load) ? null : [x.plain, c.load, p.load]; }).filter(Boolean)`);
  check("W8: no lift's target load is above last time", !a.length, a);
  check("no page errors (W8 on)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // ---- W8 switch in Plan: everyone sees it, no reason asked, only dates kept; 320 px and the PC width
  for (const [vp, tag] of [[[320, 700], "320"], [[390, 844], "phone"], [[1440, 900], "pc"]]) {
    h = await open({ now: "2026-12-21T09:00:00", hash: "#plan", token: true, vp, settings: { gymSkip: "2099-01-01", gender: tag === "pc" ? "male" : "female" } }); await h.page.waitForTimeout(400);
    const sw = await h.page.$("#holdcard [data-act=hold]"); check(`W8 ${tag}: the Hold progress switch is in Plan`, !!sw);
    if (sw) { await sw.click(); await h.page.waitForTimeout(300); }
    a = await h.ev(`({ hold: settings.hold, log: settings.holdLog || [], on: holdOn(), aria: document.querySelector("#holdcard [data-act=hold]")?.getAttribute("aria-checked"), text: document.querySelector("#holdcard")?.innerText || "", inputs: document.querySelectorAll("#holdcard input, #holdcard select, #holdcard textarea").length, over: document.documentElement.scrollWidth - innerWidth })`);
    check(`W8 ${tag}: one tap turns it on with today's date, no reason field`, a.on && a.hold === "2026-12-21" && a.aria === "true" && a.inputs === 0, a);
    check(`W8 ${tag}: the card says what it does in plain words`, /Loads, reps and sets stay where they are/.test(a.text) && !BAD.test(a.text), a.text);
    check(`W8 ${tag}: no sideways scroll`, a.over <= 0, a.over);
    await h.page.click("#holdcard [data-act=hold]"); await h.page.waitForTimeout(300);
    a = await h.ev(`({ hold: settings.hold, log: settings.holdLog, on: holdOn() })`);
    check(`W8 ${tag}: off again: only the from and to dates are kept`, !a.on && JSON.stringify(a.log) === JSON.stringify([["2026-12-21", "2026-12-21"]]), a);
    check(`no page errors (Plan ${tag})`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }

  // ---- W8 book test 3: 6 weeks on hold, the weekly run does not break, R12 fires on return
  h = await open({ now: "2027-02-08T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01" } });
  a = await h.ev(`(() => {
    // weeks 1 and 2 fully logged with dates; nothing after (the person held for 6 weeks)
    rows.filter(y => y.week === 1 || y.week === 2).forEach(y => { y.load = "50"; y.s.forEach((z, k) => { if (k < y.sets) { z.reps = "10"; z.rir = "2"; z.load = "50"; } }); y.at = isoDay(dateForIndex(dIndexOf(y))) + "T18:00"; });
    const w3 = isoDay(dateForIndex(riI0(3))), w8 = isoDay(addD(dateForIndex(riI0(8)), 6));
    settings.hold = ""; settings.holdLog = []; const off = streaks().weeks;
    settings.holdLog = [[w3, w8]]; const on = streaks().weeks;
    const pf = planFor(today0()); week = pf.week; day = pf.code || dayRows(pf.week, "D1").length && "D1"; applyMode();
    const x = dayRows(week, day).find(y => y.gap);
    return { off, on, w3, w8, week, gap: x ? x.gap : 0, back: holdBack(), name: x && x.plain };
  })()`);
  check("W8 test 3: without Hold the 6 empty weeks end the run", a.off === 0, a);
  check("W8 test 3: with Hold over those 6 weeks the run of 2 weeks stands", a.on === 2, a);
  check("W8 test 3: on return the R12 gap rule fires", a.gap >= 28, a);
  if (a.name) { await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(a.name)}); curEx = slideIx(dayRows(week, day), x); render(); })()`); await h.page.waitForTimeout(300);
    const t = await h.page.evaluate(n => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.innerText.includes(n.split(" (")[0])); return c ? c.querySelector(".coach")?.innerText || "" : ""; }, a.name);
    check("W8 test 3: the card says the load is lighter and the person picks the start load", /last trained \d+ days ago\. Pick the start load you want/.test(t), t); }
  check("no page errors (test 3)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // ---- book test 4: none of the must-not words in the app's text files (pfx.js is drawing code only: "period" is a variable)
  const root = path.resolve(__dirname, "..", ".."), hits = fs.readdirSync(root).filter(f => /\.(js|json|html)$/.test(f) && f !== "pfx.js").filter(f => BAD.test(fs.readFileSync(path.join(root, f), "utf8")));
  check("test 4: no must-not word in the app's text", !hits.length, hits);
})();
