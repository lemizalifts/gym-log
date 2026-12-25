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
  h = await go(20, 10, 2); a = await h.ev(C);   // 2 left: 22.5 kg is in reach at every growth rate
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
  a = await h.ev(C); const line = await h.page.evaluate(n => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.innerText.includes(n.split(" (")[0])); return c && c.querySelector(".sh").compareDocumentPosition(c.querySelector(".bigstep") || c.querySelector("h2")) & 4 ? c.querySelector(".bigstep").innerText : ""; }, NAME);
  check("W4: 4 kg pins on 30 kg: reps-first hold at 13.3%", a.load === 30 && a.big === 13.3, a);
  check("W4: the card offers smaller steps in Machine setup", /Smaller plates or pin steps/.test(line) && /Machine setup/i.test(line), line);
  check("no page errors (W4 pin)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // ---- W8 on: same 30 kg log that would go up to 32.5 kg
  h = await go(30, 10, 1, { hold: "2026-12-20", goals: ["fatloss"], height: "170", gender: "female" }); a = await h.ev(C);
  check("W8: Hold on: the load and reps do not go up", a.load === 30 && a.reps <= 10 && a.hold && /Hold progress is on/.test(a.why), a);
  a = await h.ev(`(() => { const x = ${X}; x.s[0].load = "30"; x.s[0].reps = "16"; x.s[0].rir = "4"; liveCalibrate(x, 0); const b = x._bump; x.s[0].reps = ""; x.s[0].rir = ""; x.week = 5; const f = failDue(x); x.week = 2; return { b, f }; })()`);
  check("W8: no 'stronger than the plan' bump in the session", !a.b || !a.b.up, a);
  check("W8: no failure set is offered", a.f === false, a);
  a = await h.ev(`(() => { const n = nutriPlan(); settings.hold = ""; const m = nutriPlan(); settings.hold = "2026-12-20"; return { on: n && [n.adj, n.kcal, n.hp], off: m && [m.adj, m.kcal] }; })()`);
  check("W8: no calorie deficit while on (Lose fat goal is 15% under when off)", a.on && a.on[0] === 0 && a.on[2] && a.off && a.off[0] < 0 && a.on[1] > a.off[1], a);
  // review: Hold removes only the goal deficit; the person's own +/- calorie changes still count, as the Me text says
  // adjV 2 = a change made with the − and + buttons on the formula of now, as a tap sets it
  a = await h.ev(`(() => { settings.kcalAdj = 200; settings.adjV = 2; const n = nutriPlan(); settings.kcalAdj = 0; const m = nutriPlan(); return [n.kcal, m.kcal, n.adj]; })()`);
  check("W8: own calorie changes (+200 kcal) still count while on", a[2] === 0 && a[0] - a[1] >= 190 && a[0] - a[1] <= 210, a);
  // the same change from before the new formula has no adjV; 2640 and 2240 are the targets of 1.295.0 for this person
  a = await h.ev(`(() => { const keep = [settings.kcalAdj, settings.adjV]; delete settings.adjV; const t = k => { settings.kcalAdj = k; return nutriPlan().kcal; }; const r = [t(200), t(-200)]; [settings.kcalAdj, settings.adjV] = keep; return r; })()`);
  check("W8: an own change from before the new formula (+200, -200 kcal) keeps its target while on", Math.abs(a[0] - 2640) <= 10 && Math.abs(a[1] - 2240) <= 10, a);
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

  // merge 22 Dec: the switch changes the calorie target at once; while on there is no weekly weight target and no "Take away 150 kcal"
  h = await open({ now: "2026-12-27T19:00:00", hash: "#plan", token: true, settings: { gymSkip: "2099-01-01", nutri: "auto", height: "170", gender: "female", age: 30, dob: "1996-03-01", goals: ["fatloss"], weight: "80", calm: false }, mut: D => { const r = D.targets.find(x => x && String(x[0]).startsWith("Calorie advice")); if (r) r[1] = "Take away 150 kcal"; } });
  await h.page.waitForTimeout(700);
  const NT = `(() => { const n = nutriPlan(); return { plan: String(n.kcal), maint: n.maint, cell: tgt("Calorie target, now"), lo: num(tgt("Target gain, low")), adv: calAdvice(), none: noAdvice(), text: ngoalTxt(n) }; })()`, n0 = await h.ev(NT);
  await h.page.click("#holdcard [data-act=hold]"); await h.page.waitForTimeout(800); const n1 = await h.ev(NT);
  check("W8: the switch moves the calorie target to maintenance at once", n0.cell === n0.plan && n1.cell === n1.plan && +n1.cell > +n0.cell && Math.abs(n1.cell - n1.maint) <= 10 && /Hold progress/.test(n1.text), [n0, n1]);
  check("W8: no weekly target shown and no calorie advice while on; the cells keep their values", n0.lo < 0 && n1.lo === n0.lo && n1.none && !n1.adv, [n0, n1]);
  await h.page.click("#holdcard [data-act=hold]"); await h.page.waitForTimeout(800); const n2 = await h.ev(NT);
  check("W8: off again: the deficit and the loss target come back", n2.cell === n0.cell && n2.lo === n0.lo, [n0, n2]);
  // typed weekly targets survive Hold on and off, and with own calorie targets the advice cell follows the switch at once
  const OW = on => h.ev(`(() => { settings.nutri = "own"; const p = (n, v) => D.targets[tgtRow(n) - 1][1] = v; if (${on}) { p("Target gain, low", "-0.5"); p("Target gain, high", "-0.3"); p("Calorie advice", "Take away 150 kcal"); } setHold(${on}); return [tgt("Target gain, low"), tgt("Target gain, high"), D.targets[tgtRow("Calorie advice") - 1][1]]; })()`);
  const o1 = await OW(true), o2 = await OW(false);
  check("W8: own targets: typed -0.5 / -0.3 stay through Hold on and off; the old 2-week advice in the sheet empties and does not come back (K1)", o1[0] === "-0.5" && o1[1] === "-0.3" && o1[2] === "" && o2[0] === "-0.5" && o2[1] === "-0.3" && o2[2] === "", [o1, o2]);
  a = await h.ev(`(() => { settings.hold = "2026-12-20"; const t = () => holdCard(), ad = t(); settings.calm = true; const c = t(); settings.calm = false; settings.hold = ""; return { ad: /calorie/.test(ad), calm: /calorie/.test(c) }; })()`);
  check("W8: no calorie words on the Hold card with weight and calories hidden", a.ad && !a.calm, a);
  check("no page errors (W8 calories)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  // merge 22 Dec: reps past the range top (W4, big steps, bodyweight lifts) stay as they were
  h = await go(20, 13, 2, { hold: "2026-12-20" }); a = await h.ev(C);
  check("W8: 13 reps last time in an 8-10 range: Hold keeps 13, not 10", a.load === 20 && a.reps === 13, a); await h.browser.close();
  // the lazy files keep the card's promise too: no retest offer, no back-off sets and no finisher while on
  h = await open({ now: "2027-01-13T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01", ptFin: 1, goals: ["fitness"] },
    mut: D => D.log.filter(r => r[26] === "Romanian deadlift" && +r[0] >= 1 && +r[0] <= 4).forEach(v => { while (v.length < 34) v.push(""); v[7] = String(57.5 + 2.5 * +v[0]); [8, 10, 12].forEach(k => { v[k] = "9"; v[k + 1] = "2"; }); for (let k = 29; k < 32; k++) v[k] = v[7]; }) });
  a = await h.ev(`(async () => { await Promise.all([sessLoad(), cgLoad(), ptLoad()]); week = 5; day = "D3"; applyMode();
    const rs = dayRows(5, "D3"), see = () => ({ rt: rs.filter(x => cgApi.rt(x, coach(x))).length, bo: rs.filter(x => /sbo/.test(sessApi.card(x) + sessApi.under(x))).length, fin: /ptfin/.test(ptApi.end(rs)) });
    settings.boff = Object.fromEntries(rs.map(x => [x.plain, 1])); const off = see(); settings.hold = "2027-01-12"; const on = see(); return { off, on }; })()`);
  check("W8: no retest, back-off sets or finisher while on; all three show when it is off", a.off.rt > 0 && a.off.bo > 0 && a.off.fin && !a.on.rt && !a.on.bo && !a.on.fin, a); await h.browser.close();

  // W4 and the card in the session agree; the reps goal stops at 30; a damaged holdLog cell is dropped
  h = await go(20, 10, 2); a = await h.ev(`(() => { const x = ${X}, c = coach(x), z = x.s[0], k = Object.assign({}, z); Object.assign(z, { reps: "11", rir: "3", load: String(c.load) }); liveCalibrate(x, 0); const b1 = x._bump && x._bump.up; Object.assign(z, { reps: "13", rir: "4" }); liveCalibrate(x, 0); const b2 = x._bump && x._bump.up; Object.assign(z, k); x._bump = null; x.reps = "20-30"; const y = prevDone(x); y.reps = "20-30"; y.s.forEach(q => { if (q.reps !== "") q.reps = "30"; }); vrMemo = null; const d = coach(x);
    return { big: c.big, b1, b2, r: d.reps, why: d.why, set: [SET_LISTS.includes("holdLog"), SET_ARR.has("holdLog")] }; })()`);
  check("W4: 11 reps with 3 left does not say 'stronger, go heavier' before the reps goal; 13 with 4 left may", !!a.big && !a.b1 && a.b2 === true, a);
  check("W4: never a goal over 30 reps", a.r <= 30 && !/reach 3[1-9]/.test(a.why), a);
  check("W8: holdLog is checked as a list", a.set[0] && a.set[1], a.set); await h.browser.close();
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
