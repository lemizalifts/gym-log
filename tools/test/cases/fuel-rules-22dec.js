// Fuel book target rules (22 Dec): who gets a deficit, how large it may be, what training and body size add.
// Run: node tools/test/cases/fuel-rules-22dec.js
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const who = s => Object.assign({}, f3, { settings: Object.assign({}, f3.settings, { nutri: "auto", weight: "80", height: "180", age: 30, dob: "1996-06-01", gender: "male", activity: "some", goals: ["muscle"], days: 3, planDays: 3, mins: 60, units: { h: "cm", w: "kg" } }, s) });
const light = d => { d.daily.forEach(r => { if (r) r[8] = ""; }); const r = d.targets.find(v => v && v[0] === "Start bodyweight"); if (r) r[1] = "58"; };   // no weigh-ins, 58 kg at the start
(async () => {
  const h = await open(who({})); await h.page.waitForTimeout(700);
  // one body per call; age is set by birth date
  const plan = (s, kg) => h.ev(`(() => { const s = ${JSON.stringify(s)}; if (s.age) s.dob = (2026 - s.age) + "-06-01"; Object.assign(settings, { height: "180", age: 30, dob: "1996-06-01", gender: "male", activity: "some", days: 3, planDays: 3, mins: 60, kcalAdj: 0, maintWk: null, split: "fb3", calm: null }, s); return nutriPlan(${kg}); })()`);
  let n = await plan({ goals: ["fatloss"] }, 58);   // BMI 17.9
  check("BMI under 18.5 + Lose fat: no deficit (26A.18 E2)", n.hold === "bmi" && n.kcal >= n.maint - 5, n);
  n = await plan({ goals: ["fatloss"], kcalAdj: -300 }, 58);
  check("BMI under 18.5 + Lose fat: an own change of -300 kcal does not bring the deficit back", n.kcal >= n.maint - 5, n);
  n = await plan({ goals: ["fatloss"] }, 80);
  check("BMI 24.7, age 30 + Lose fat: 15% deficit kept", !n.hold && n.adj === -0.15 && Math.abs(n.kcal - n.maint * 0.85) <= 6, n);
  n = await plan({ goals: ["fatloss"], age: 65 }, 75);   // BMI 23.1
  check("age 65, BMI 23 + Lose fat: no deficit (2.10)", n.hold === "age60" && Math.abs(n.kcal - n.maint) <= 5, n);
  n = await plan({ goals: ["fatloss"], age: 65, kcalAdj: -300 }, 75);
  check("age 65, BMI 23 + Lose fat: an own change of -300 kcal does not bring a deficit back", n.kcal >= n.maint - 5, n);
  n = await plan({ goals: ["fatloss"], age: 65 }, 95);   // BMI 29.3
  check("age 65, BMI 29 + Lose fat: a deficit, at most 0.75% of body weight a week", n.kcal < n.maint && n.maint - n.kcal <= 95 * 0.0075 * 1100 + 6, n);
  n = await plan({ goals: ["fatloss", "muscle"], activity: "hard", exp: "lt1", days: 6, planDays: 6, split: "own" }, 110);
  check("Lose fat + Build muscle, big burn: the deficit stops at 500 kcal (2.1)", n.maint > 3400 && Math.abs(n.maint - n.kcal - 500) <= 6, n);
  check("... and this body really had more than 500 kcal at 15%", n.cap === true && n.maint * 0.15 > 500, n);
  n = await plan({ goals: ["fitness"], activity: "hard" }, 80);
  check("training counts at 75% (1.2): 3 x 60 min at 80 kg = 64 kcal a day", n.train === 64, n.train);
  n = await plan({ goals: ["fitness"], activity: "desk" }, 80);
  check("a desk job and 3 sessions: only the real training time counts, no minimum of 1.4 x resting burn", Math.abs(n.maint - 1.25 * n.rmr - 64) <= 2, n);
  n = await plan({ goals: ["fitness"], activity: "desk", days: 2, planDays: 2, split: "own" }, 80);
  check("2 sessions a week add less than 3", Math.abs(n.maint - 1.25 * n.rmr - 43) <= 2, n);
  n = await plan({ goals: ["fatloss", "muscle"], exp: "3plus" }, 80);
  check("Lose fat + Build muscle, trained: 10% under the first guess, with the protein of maintenance", n.adj === -0.1 && Math.abs(n.kcal - n.maint * 0.9) <= 6 && n.pPer === 2, n);
  const kit = { kcal: 2350, burn: null, day: "2026-12-22" }; n = await plan({ goals: ["fatloss", "muscle"], kitchenPlan: kit, kcalAdj: -700 }, 80);
  check("the number of Gym Nut Kitchen wins over the formula and an older own change", n.kcal === 2350 && n.kit, n);
  n = await plan({ goals: ["muscle"], kitchenPlan: { kcal: 2350, goal: "recomp" } }, 80); check("... until the goal changes here: a surplus is not held at the old number", !n.kit && n.kcal > n.maint, n);
  n = await plan({ goals: ["fatloss", "muscle"], kitchenPlan: { kcal: 1100 } }, 80); check("... but never under the lowest target", n.kcal >= n.floor && n.low, n);
  n = await plan({ goals: ["muscle"], age: 15, kitchenPlan: { kcal: 1500 } }, 60); check("... and never under 18", !n.kit && n.kcal > n.maint, n);
  const wk = await h.ev(`(() => { const d = isoDay(today0()); Object.assign(settings, { goals: ["fatloss"], age: 30, dob: "1996-06-01", maintWk: { from: d, to: d }, kitchenPlan: { kcal: 2350, burn: null, rest: 2600 } }); const a = nutriPlan(80).kcal; delete settings.kitchenPlan.rest; const b = nutriPlan(80); settings.kitchenPlan.burn = 2700; const c = nutriPlan(80).kcal; delete settings.maintWk; delete settings.kitchenPlan; return [a, b.kcal === Math.round(b.maint / 10) * 10 && b.kcal > 2350, c]; })()`);
  // an older Kitchen sends no number for that week; the plan number is a deficit, and the text says maintenance
  check("maintenance week with a Kitchen number: its number for that week, else its burn, else the maintenance worked out here", String(wk) === "2600,true,2700", wk);
  const OLD = { hold: 2580, big: 3680, teen: 2528 };   // what the app before this change (1.295.0) gives for the same people
  await h.ev(`meApiLoad().then(() => 1)`);
  const old = await h.ev(`(() => { const keep = JSON.parse(JSON.stringify(settings)), P = o => { for (const k of ["kcalAdj", "adjV", "hold", "maintWk", "kitchenPlan"]) delete settings[k]; Object.assign(settings, { gender: "male", height: "180", age: 30, dob: "1996-06-01", exp: "3plus", days: 5, planDays: 5, mins: 80, activity: "desk", split: "own", goals: ["fatloss", "muscle"] }, o); return nutriPlan(80); };
    const r = { hold: P({ hold: isoDay(today0()), kcalAdj: -200 }).kcal, big: P({ kcalAdj: 900 }).kcal, text: P({ kitchenPlan: { kcal: "2350", burn: null } }).kcal, none: P({}).kcal };
    P({ kcalAdj: 900 }); nutriApply(); route = "me"; location.hash = "#me/targets"; render(); const b = document.querySelector("[data-act='cal+']"); r.tap = !!b; if (b) b.click(); r.after = nutriPlan(80).kcal;
    r.teen = P({ age: 13, dob: "2013-06-01", height: "170", exp: "start", days: 3, planDays: 3, mins: 60, goals: ["fitness"] }) && nutriPlan(58).maint;
    for (const k of Object.keys(settings)) delete settings[k]; Object.assign(settings, keep); return r; })()`);
  check("Hold progress with an own change of -200 from before: the target does not move", old.hold === OLD.hold, old);
  check("an own change of +900 from before: the target does not move, and + does not lower it", old.big === OLD.big && old.tap && old.after >= old.big, old);
  check("a Kitchen number saved as text is not used", old.text === old.none, old);
  check("under 18 the first guess stays as it was", old.teen === OLD.teen, old);
  const prG = await h.ev(`(() => { const keep = [settings.goals, settings.exp], r = {}; for (const exp of ["start", "1to3", "3plus"]) { settings.exp = exp; r[exp] = [["fatloss"], ["fatloss", "muscle"], ["muscle"], ["fitness"]].map(g => { settings.goals = g; return nutriPlan(80).pPer; }).join(); } [settings.goals, settings.exp] = keep; return r; })()`);
  check("a change of goal does not move the protein target", prG.start === "1.6,1.6,1.6,1.6" && prG["1to3"] === "1.8,1.8,1.8,1.8" && prG["3plus"] === "2,2,2,2", prG);
  // never under 1,500 kcal: every sex, goal and size, an own change of -1,000, a low Kitchen number, and the sheet's own advice
  const min = await h.ev(`(() => { const keep = JSON.parse(JSON.stringify(settings)), xs = []; for (const gender of ["male", "female", ""]) for (const goals of [["fatloss"], ["fatloss", "muscle"], ["fitness"], ["muscle"]]) for (const kg of [40, 48, 60]) for (const [age, dob] of [[15, "2011-06-01"], [30, "1996-06-01"], [80, "1946-06-01"]]) for (const x of [{}, { kcalAdj: -1000, adjV: 2 }, { kitchenPlan: { kcal: 1100, burn: null } }]) { for (const k of ["kcalAdj", "adjV", "kitchenPlan", "hold", "maintWk"]) delete settings[k]; Object.assign(settings, { gender, goals, age, dob, height: "150", activity: "desk", days: 1, planDays: 1, mins: 30, exp: "start" }, x); xs.push(nutriPlan(kg).kcal); }
    delete settings.kitchenPlan; delete settings.kcalAdj; Object.assign(settings, { gender: "female", goals: ["fatloss"], age: 30, dob: "1996-06-01", height: "165" }); const t = 90, days = D.daily.slice(60, 91).map(x => x[8]), c = D.targets[tgtRow("Calorie target, now") - 1], was = c[1], cc = settings.calChg, say = k => { nutriPlan(60); planHold = ""; c[1] = String(k); return calAdvice(t); }; delete settings.calChg; const tl = D.targets[tgtRow("Target gain, low") - 1], th = D.targets[tgtRow("Target gain, high") - 1], band = [tl[1], th[1]]; tl[1] = "-0.4"; th[1] = "-0.3"; for (let i = 60; i <= t; i++) D.daily[i][8] = "60"; const adv = [say(1600), say(1650)]; c[1] = was; tl[1] = band[0]; th[1] = band[1]; days.forEach((x, k) => { D.daily[60 + k][8] = x; }); if (cc) settings.calChg = cc;
    for (const k of Object.keys(settings)) delete settings[k]; Object.assign(settings, keep); return { min: Math.min(...xs), adv }; })()`);
  check("never a target under 1,500 kcal, for anyone", min.min === 1500, min);
  check("the advice does not take a target under 1,500 kcal", /never suggests less than 1,500/.test(min.adv[0]) && /^Take away 150 kcal/.test(min.adv[1]), min);
  const hp = await h.ev(`(() => { Object.assign(settings, { goals: ["fatloss", "muscle"], age: 30, dob: "1996-06-01", exp: "3plus", hold: isoDay(today0()), kitchenPlan: { kcal: 2350, burn: null, rest: 2600 } }); const a = nutriPlan(80); settings.hold = ""; const b = nutriPlan(80).kcal; delete settings.kitchenPlan; return [a.kcal, a.hp, b]; })()`);
  check("Hold progress: the Kitchen's number without the deficit, then the plan again", hp.join() === "2600,true,2350", hp);
  const tap = await h.ev(`(() => { Object.assign(settings, { goals: ["fatloss", "muscle"], age: 30, dob: "1996-06-01", kitchenPlan: { kcal: 2350, burn: null, day: "2026-12-22" } }); delete settings.kitchenLink; nutriApply(); route = "me"; location.hash = "#me/targets"; render(); document.querySelector('[data-act="cal+"]').click(); return [settings.kitchenLink, settings.kitchenPlan.kcal, num(tgt("Calorie target, now"))]; })()`);
  check("+ changes the shared number, and the app says that it reads it", String(tap) === "1,2400,2400", tap);
  const move = await h.ev(`(() => { delete settings.kitchenPlan; delete settings.adjV; Object.assign(settings, { goals: ["muscle"], height: "182", activity: "desk", days: 5, planDays: 5, split: "own", mins: 120, exp: "3plus", kcalAdj: -700 }); const n = nutriPlan(80), old = Math.round(Math.max(1.4 * n.rmr, 1.25 * n.rmr + 0.75 * 4 * 80 * 10 / 7) * 1.05 - 700); nutriApply(); const kept = settings.kcalAdj, was = nutriPlan().kcal; document.querySelector('[data-act="cal+"]').click(); return [old, n.kcal, kept, nutriPlan().kcal - was, settings.adjV]; })()`);
  check("a target set with + and - before the new formula stays, and + adds 50 to it", Math.abs(move[0] - move[1]) <= 40 && move[2] === -700 && Math.abs(move[3] - 50) <= 10 && move[4] === 2, move);
  // Me > Targets, "How it is worked out": maintenance, the goal's percent and the own change on the screen add up to the target
  for (const [who, s] of [["changed with − before the new formula", { kcalAdj: -400 }], ["changed with − on the new formula", { kcalAdj: -200, adjV: 2 }], ["no own change", { kcalAdj: 0 }], ["own change in a maintenance week", { kcalAdj: -200, adjV: 2, goals: ["fatloss"], week: 1 }]]) {
    const r = await h.ev(`(() => { const s = ${JSON.stringify(s)}, d = isoDay(today0()); delete settings.kitchenPlan; delete settings.adjV; Object.assign(settings, { goals: ["muscle"], height: "182", weight: "95", age: 30, dob: "1996-06-01", exp: "3plus", days: 4, planDays: 4, mins: 60, maintWk: s.week ? { from: d, to: d } : null }, s); delete settings.week; nutriApply(); route = "me"; location.hash = "#me/targets"; render(); const t = document.getElementById("view").textContent, n = nutriPlan(); settings.maintWk = null; return { t: t.slice(t.indexOf("maintenance about"), t.indexOf("Protein " + n.pPer)), kcal: n.kcal, floor: n.floor }; })()`);
    const m = +/maintenance about (\d+)/.exec(r.t)?.[1], pct = /\(([+−])([\d.]+)%/.exec(r.t), own = /, ([+−-]?)(\d+) kcal (?:from your own changes|to keep)/.exec(r.t), sum = m * (1 + (pct ? (pct[1] === "+" ? 1 : -1) * pct[2] / 100 : 0)) + (own ? (own[1] === "+" ? 1 : -1) * own[2] : 0);
    check("the sum on Me > Targets is the target: " + who, Math.abs(sum - r.kcal) <= 15 && r.kcal > r.floor + 10 && !!own === (who.startsWith("changed")), [Math.round(sum), r]);
  }
  const pr = []; for (const kg of [80, 89, 95, 97.2, 97.3, 120, 160]) pr.push((await plan({ goals: ["fatloss"] }, kg)).prot);
  check("protein never falls as body weight rises (4.6)", pr.every((p, i) => !i || p >= pr[i - 1]), pr);
  n = await plan({ goals: ["muscle"], age: 15 }, 60);
  check("age 15 + Build muscle: never under maintenance", n.kcal >= n.maint - 5 && n.kcal > n.maint, n);
  check("... and the text says so (it said 'at maintenance')", /never sets your target under maintenance/.test(await h.ev("TEEN_FOOD")));
  n = await plan({ goals: ["fatloss"], age: 65, kcalAdj: -900 }, 80);
  check("age 65 + own change of -900 kcal: still at most 0.75% of body weight a week (660 kcal)", n.maint - n.kcal <= 666, n);
  check("age 65, lean, Lose fat: the review does not treat it as a cut", (await plan({ goals: ["fatloss"], age: 65 }, 75)).hold === "age60" && await h.ev(`(() => { planHold = "age60"; const g = goalMode(); planHold = ""; return g !== "cut" && goalMode() === "cut"; })()`));
  // + then - on a held target comes back to the same number, at every height
  const back = await h.ev(`(() => { Object.assign(settings, { goals: ["fatloss"], age: 30, dob: "1996-06-01", kcalAdj: 0 }); const bad = []; for (let c = 170; c < 190; c++) { settings.height = String(c); const kg = 17.5 * (c / 100) ** 2, n = nutriPlan(kg), lo = Math.max(-KADJ, Math.ceil((n.floor - n.base - 1) / 50) * 50); if (lo > 0) bad.push([c, lo]); } settings.kcalAdj = 0; return bad; })()`);
  check("+ then - returns to the held target at every height", !back.length, back);
  await h.browser.close();

  // the numbers hide at once when Lose fat is tapped, and come back when it is taken off
  { const o = who({ weight: "58", goals: ["muscle"] }); delete o.settings.calm; const g = await open(Object.assign(o, { hash: "#me/profile", mut: light })); await g.page.waitForTimeout(700);
    const tap = async () => { await g.page.evaluate(() => { document.querySelectorAll("details").forEach(d => d.open = true); document.querySelector('[data-act="goaltog"][data-v="fatloss"]').click(); }); await g.page.waitForTimeout(700); return g.ev("[calmMode(), !!document.querySelector('#calV'), settings.goals.join('+'), calAdvice()]"); };
    const on = await tap(), off = await tap();
    check("Me: tap Lose fat at BMI 17.9 hides the numbers at once, with no calorie advice", on[0] === true && /fatloss/.test(on[2]) && on[3] === "", on);
    check("Me: take Lose fat off and they come back", off[0] === false && !/fatloss/.test(off[2]), off); await g.browser.close(); }
  // one mistyped weight: 85 kg on Lose fat, no other weigh-in, types 45; Today opens again and the box is there to correct it
  { const o = who({ weight: "85", goals: ["fatloss"] }); delete o.settings.calm; const g = await open(Object.assign(o, { mut: d => { light(d); const r = d.targets.find(v => v && v[0] === "Start bodyweight"); if (r) r[1] = "85"; } })); await g.page.waitForTimeout(700);
    const type = async v => { await g.page.evaluate(v => { document.querySelectorAll("details").forEach(d => d.open = true); const e = document.querySelector('#view input[data-col="I"]'); if (e) { e.value = v; e.dispatchEvent(new Event("change", { bubbles: true })); } }, v); await g.page.waitForTimeout(500); };
    const seen = () => g.page.evaluate(() => { document.querySelectorAll("details").forEach(d => d.open = true); return [!!document.querySelector('#view input[data-col="I"]'), !!document.querySelector('#view input[data-col="K"]')]; });
    const go = async x => { await g.page.evaluate(x => { location.hash = x; }, x); await g.page.waitForTimeout(500); };
    const k0 = await g.ev("nutriPlan().kcal"); await type("45"); await go("#me/profile"); const me = await g.page.evaluate(() => !!document.querySelector("#pW")); await go("#today"); const b = await seen(), held = await g.ev("planHold");
    check("85 kg types 45 once: Today keeps the weight box, calories are hidden", held === "bmi" && b[0] && !b[1], [held, b]);
    check("... and Me keeps Weight today", me);
    await type("85"); await go("#me/profile"); await go("#today"); const a = await seen();
    check("... typing 85 brings the target and the calories box back", (await g.ev("nutriPlan().kcal")) === k0 && a[0] && a[1], [k0, await g.ev("nutriPlan().kcal"), a]);
    await g.ev(`(() => { const i = dailyIndexFor(today0()); D.daily[i][8] = "57"; D.daily[i - 1][8] = "57"; render(); return 1; })()`); const two = await seen();
    check("two weigh-ins under BMI 18.5: the weight box is hidden too", !two[0] && !two[1], two);
    check("mistyped weight: no errors", !g.errs.length, g.errs.slice(0, 3)); await g.browser.close(); }
  // PC setup
  { const nf = PROFILES.find(p => p.name === "new-friend").opt, g = await open(Object.assign({}, nf, { vp: [1440, 900] }));
    await g.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
    await g.ev(`(() => { Object.assign(ob, { name: "Sam", gender: "male", age: 30, hcm: 180, wkg: 58, act: "some", goals: ["fatloss"], exp: "lt1", wdays: [0, 2, 4], days: 3, mins: 60, split: "fb3", wear: "None", start: "2026-12-21" }); ob.pc = 10; obpApi.obpShow(true); return 1; })()`); await g.page.waitForTimeout(1000);
    const t = await g.page.evaluate(() => document.querySelector("#onboard").innerText);
    check("PC setup at BMI 17.9 + Lose fat: protein and Beat show, calories and weight do not", /g protein/.test(t) && /beateatingdisorders/.test(t) && !/kcal|58 kg/.test(t), (t.match(/.*(kcal|58 kg).*/g) || []).slice(0, 4));
    await g.ev(`(() => { Object.assign(ob, { age: 16, guard: true, wkg: 60, goals: ["muscle"] }); obpApi.obpShow(true); return 1; })()`); await g.page.waitForTimeout(1000);
    const t16 = await g.page.evaluate(() => document.querySelector("#onboard").innerText);
    check("PC setup at 16: no body weight and no comparison with an athlete's weight", !/60 kg|Olympic/.test(t16), (t16.match(/.*(60 kg|Olympic).*/g) || []).slice(0, 3));
    check("PC setup: no errors", !g.errs.length, g.errs.slice(0, 3)); await g.browser.close(); }

  // what the screens show
  for (const [name, s, wantCalm] of [["BMI 17.9 + Lose fat", { weight: "58", goals: ["fatloss"] }, true], ["BMI 17.9 + Build muscle", { weight: "58", goals: ["muscle"] }, false], ["BMI 17.9 + Lose fat, calm set to off by the person", { weight: "58", goals: ["fatloss"], calm: false }, false]]) {
    const o = who(s); if (s.calm == null) delete o.settings.calm;
    const g = await open(Object.assign(o, { hash: "#me/targets", mut: light })); await g.page.waitForTimeout(900);
    const c = await g.ev("[calmMode(), nutriPlan() && nutriPlan().kg, nutriPlan() && nutriPlan().hold]");
    check(`${name}: weight and calories hidden = ${wantCalm}`, c[0] === wantCalm, c);
    if (s.calm === false) { const t = await g.page.evaluate(() => { document.querySelectorAll("details").forEach(d => d.open = true); return (document.querySelector("#view").textContent.match(/How it is worked out.{0,900}/) || [""])[0]; });
      check("Me › Targets gives the reason and Beat, with no body comment", /The app sets no deficit here/.test(t) && /beateatingdisorders\.org\.uk/.test(t) && !/underweight|BMI is/i.test(t), t); }
    check(`${name}: no errors`, !g.errs.length, g.errs.slice(0, 3)); await g.browser.close();
  }
  // the sheet's weekly rate (Targets B12:B13) after main's U6 rule: a held person is at maintenance, so the sheet must not ask for a loss
  for (const [name, s, kg, want] of [["age 65, BMI 23, Lose fat (held)", { age: 65, dob: "1961-06-01" }, 63, "none"], ["BMI 17.9, Lose fat (held)", {}, 49, "none"], ["BMI 28, age 30, Lose fat", {}, 76, "0.7"], ["BMI 31, age 30, Lose fat", {}, 85, "1"]]) {
    const g = await open({ now: "2026-12-27T19:00:00", hash: "#progress/body", settings: Object.assign({ nutri: "auto", goals: ["fatloss"], height: 165, gender: "female", age: 30, dob: "1996-03-01", calm: false, weight: String(kg) }, s), mut: D => D.daily.slice(0, 14).forEach(r => { r[8] = String(kg); r[9] = String(kg); }) });
    await g.page.waitForTimeout(700);
    const r = await g.ev(`(() => { const n = nutriApply(); return { hold: n.hold, kcal: n.kcal, maint: n.maint, lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")) }; })()`);
    if (want === "none") check(`${name}: the sheet gets no weekly loss target (at most the 0.1% steady-weight band)`, !!r.hold && r.lo >= -Math.round(kg * 0.1) / 100 && r.hi >= 0, r);
    else check(`${name}: weekly loss target is 0.5 to ${want}% of body weight (Fuel 2.1)`, !r.hold && r.hi === -Math.round(kg * 0.5) / 100 && r.lo === -Math.round(kg * +want) / 100, r);
    await g.browser.close();
  }
})();
