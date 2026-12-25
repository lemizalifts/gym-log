// Weekly body-weight target (Targets B12:B13) against the calorie goal.
// A goal at maintenance aims for a steady weight (Fuel 2.3), never a gain. Under 18 and held under BMI 18.5: no weekly
// target and no "Add / Take away 150 kcal", in the app and in the sheet cell.
// Run: node tools/test/cases/rate-goal.js
const { open, check } = require("../lib.js");
const base = { nutri: "auto", height: 165, gender: "female", age: 45, dob: "1981-03-01", calm: false };
const mk = (kg, adv, cells) => D => { D.daily.slice(0, 14).forEach(r => { r[8] = String(kg); r[9] = String(kg); }); const set = (l, v) => { const r = D.targets.find(x => x && String(x[0]).startsWith(l)); if (r) r[1] = v; };
  if (adv != null) set("Calorie advice", adv); if (cells) { set("Target gain, low", cells[0]); set("Target gain, high", cells[1]); } };
const go = async (s, kg, adv, cells, opt) => { const h = await open(Object.assign({ now: "2026-12-27T19:00:00", hash: "#progress/body", settings: Object.assign({}, base, { weight: String(kg) }, s), mut: mk(kg, adv, cells) }, opt)); await h.page.waitForTimeout(700); return h; };
const READ = `(async () => { const n = nutriApply(); render(); await new Promise(r => setTimeout(r, 900)); const t = document.querySelector("#view").innerText, a = "Targets!B" + tgtRow("Calorie advice");
  return { goal: n.goal, hold: n.hold || "", kcal: n.kcal, maint: n.maint, lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")), line: (t.match(/Target [^\\n.]*(\\.\\d[^\\n.]*)*/) || [""])[0], adv: /150 kcal/.test(t), card: /Body weight/.test(t),
    advW: queue.flatMap(x => x.data || []).filter(x => x.range === a).map(x => x.values[0][0]), errs: 0 }; })()`;
(async () => {
  const r2 = v => Math.round(v) / 100;
  for (const [name, s, kg] of [["Maintenance (Get fitter)", { goals: ["fitness"] }, 70], ["Build muscle at BMI 30+", { goals: ["muscle"] }, 90], ["Lose fat, lean, age 65 (held at maintenance)", { goals: ["fatloss"], age: 65, dob: "1961-06-01" }, 63]]) {
    const h = await go(s, kg, "Add 150 kcal"), r = await h.ev(READ);
    check(`${name}: the sheet's weekly target is a steady weight, 0.1% of body weight up or down`, r.lo === -r2(kg * 0.1) && r.hi === r2(kg * 0.1) && Math.abs(r.kcal - r.maint) <= 6, r);
    check(`${name}: Progress says steady weight, not a gain`, /steady weight/.test(r.line) && !/Target gain|Target loss/.test(r.line), r.line);
    check(`${name}: no errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  let h = await go({ goals: ["fatloss", "muscle"], exp: "lt1" }, 62, null), r = await h.ev(READ);
  check("Build muscle and lose fat, lean new lifter (10% under): target is steady to a small loss, 0 to 0.25% a week", r.goal === "recomp-lean" && r.lo === -r2(62 * 0.25) && r.hi === 0 && /Target loss from week 3: 0–0\.2 kg/.test(r.line), r); await h.browser.close();
  h = await go({ goals: ["fatloss", "muscle"], exp: "3plus" }, 70, null); r = await h.ev(READ);
  check("Build muscle and lose fat, trained (calories start 10% under): steady to a small loss, 0 to 0.25% a week", r.goal === "recomp" && r.lo === -r2(70 * 0.25) && r.hi === 0, r); await h.browser.close();
  h = await go({ goals: ["fitness"] }, 70, null); await h.ev(READ);
  r = await h.ev(`(() => { delete settings.calChg; const t = 90, go = k => { for (let i = 60; i <= t; i++) D.daily[i][8] = (70 + k / 7 * (i - t)).toFixed(3); return calAdvice(t); }; return [go(0), go(0.12), go(0.3), go(-0.3)]; })()`);
  check("Maintenance: a flat weight says Keep, not Add; 0.3 kg a week up or down says so", /inside the target/.test(r[0]) && /inside the target/.test(r[1]) && /^Take away 150/.test(r[2]) && /^Add 150/.test(r[3]), r); await h.browser.close();
  h = await go({ goals: ["muscle"] }, 62, null); r = await h.ev(READ);
  check("Build muscle (surplus): the gain target stays 0.1 to 0.25 kg", r.lo === 0.1 && r.hi === 0.25 && /Target gain from week 3: 0\.1–0\.25 kg/.test(r.line), r); await h.browser.close();
  h = await go({ goals: ["fatloss"] }, 80, null); r = await h.ev(READ);
  check("Lose fat, adult: the loss target stays", r.lo === -0.56 && r.hi === -0.4 && /Target loss/.test(r.line), r); await h.browser.close();
  h = await go({ goals: ["fitness"] }, 70, null, ["0.3", "0.5"]); r = await h.ev(READ);
  check("Maintenance: numbers the person typed in the sheet stay", r.lo === 0.3 && r.hi === 0.5, r); await h.browser.close();
  h = await go({ goals: ["fitness"] }, 70, "Keep calories"); r = await h.ev(READ);
  check("adult with a working advice cell: the app does not write to that cell", r.advW.length === 0, r.advW); await h.browser.close();
  h = await go({ goals: ["fatloss"], height: 180 }, 58, "Take away 150 kcal"); r = await h.ev(READ);   // BMI 17.9
  check("adult held under BMI 18.5: no weekly target on screen, no loss target and no advice in the sheet", r.hold === "bmi" && !(r.lo < 0) && !r.line && !r.adv && r.advW.length === 1 && r.advW[0] === "", r); await h.browser.close();
  // faults the review found (22 Dec)
  h = await go({ goals: ["fatloss"], rateW: [[-0.07, 0.07]] }, 70, "Keep calories", ["-0.07", "0.07"]); r = await h.ev(READ);
  check("second phone (no stored copy on this phone): the steady target the app wrote on the other phone follows a new Lose fat goal", r.lo === -0.49 && r.hi === -0.35 && /Target loss/.test(r.line), r);
  r = await h.ev(`settings.rateW`); check("... and the app keeps its last pair in settings, which sync to the other phone", String(r?.[0]) === "-0.49,-0.35", r); await h.browser.close();
  h = await go({ goals: ["fatloss"], age: 16, dob: "2010-03-01" }, 60, "Take away 150 kcal", ["-0.42", "-0.3"]); r = await h.ev(READ);
  check("age 16, loss target written from another phone: it still goes", r.lo === 0.1 && r.hi === 0.25 && r.advW[0] === "", r); await h.browser.close();
  h = await go({ goals: ["fatloss"], age: 16, dob: "2010-03-01", nutri: "manual" }, 60, "Take away 150 kcal", ["-0.42", "-0.3"]);
  r = await h.ev(`(async () => { nutriApply(); render(); await new Promise(r => setTimeout(r, 900)); const a = "Targets!B" + tgtRow("Calorie advice"); return { lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")), advW: queue.flatMap(x => x.data || []).filter(x => x.range === a).map(x => x.values[0][0]), kcal: tgt("Calorie target, now") }; })()`);
  check("age 16 with own targets (I set them): the sheet's advice cell is emptied and the loss target goes", r.lo === 0.1 && r.hi === 0.25 && r.advW.length === 1 && r.advW[0] === "", r); await h.browser.close();
  h = await go({ goals: ["fitness"], nutri: "manual" }, 70, "Keep calories", ["0.1", "0.25"]);
  r = await h.ev(`(async () => { const k = tgt("Calorie target, now"); nutriApply(); await new Promise(r => setTimeout(r, 900)); return { same: tgt("Calorie target, now") === k, lo: num(tgt("Target gain, low")), w: queue.flatMap(x => x.data || []).length }; })()`);
  check("adult with own targets: the app writes nothing", r.same && r.lo === 0.1 && r.w === 0, r); await h.browser.close();
  h = await go({ goals: ["fatloss", "muscle"], exp: "lt1", age: 65, dob: "1961-06-01" }, 62, "Keep calories"); r = await h.ev(READ);
  check("age 65, lean, new lifter, both goals (held at maintenance): steady weight, not a loss", r.hold === "age60" && r.lo === -0.06 && r.hi === 0.06 && /steady weight/.test(r.line), r); await h.browser.close();
  h = await go({ goals: ["fitness"] }, 70, "Keep calories", ["-0.5", "0.2"]); r = await h.ev(READ);
  check("typed uneven range: it stays and the screen names both ends", r.lo === -0.5 && r.hi === 0.2 && /between 0\.5 kg down and 0\.2 kg up a week/.test(r.line), r); await h.browser.close();
  h = await go({ goals: ["fitness"], height: 165 }, 70, "Keep calories", ["-0.07", "0.07"]);
  r = await h.ev(`(async () => { const set = (l, v) => { const r = D.targets.find(x => x && String(x[0]).startsWith(l)); if (r) r[1] = v; }; settings.rateW = [[-0.07, 0.07]]; const q0 = queue.length;
    ls.set("gl.cview", { id: "lifter", name: "L", who: "L", at: 1 }); const cv = CV(); D.daily.slice(0, 14).forEach(r => { r[8] = "90"; r[9] = "90"; }); set("Target gain, low", "0.1"); set("Target gain, high", "0.25"); set("Calorie advice", ""); nutriApply(); await new Promise(r => setTimeout(r, 900));
    const inCv = String(settings.rateW), adv = nutriApply.adv || 0, lo = num(tgt("Target gain, low")); ls.del("gl.cview"); return { cv: !!cv, inCv, adv, lo, queued: queue.length - q0 }; })()`);
  check("coach view: the lifter's sheet and the coach's own stored pair are left alone", r.cv && r.inCv === "-0.07,0.07" && !r.adv && r.lo === 0.1 && r.queued === 0, r); await h.browser.close();
  h = await go({ goals: ["fatloss"], rateW: [[-0.49, -0.35], [-0.07, 0.07]] }, 70, "Keep calories", ["-0.07", "0.07"]); r = await h.ev(READ);
  check("goal changed, then a reload before the sheet write: the old steady target still goes", r.lo === -0.49 && r.hi === -0.35, r); await h.browser.close();
  h = await go({ goals: ["fitness"] }, 70, "Keep calories", ["0", "0"]); r = await h.ev(READ);
  check("a typed 0 and 0 stays", r.lo === 0 && r.hi === 0, r); await h.browser.close();
  // standard cases: no signal and a fast double call
  h = await go({ goals: ["fitness"] }, 70, "", null, { token: true, mode: "offline" });
  r = await h.ev(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), q = () => queue.flatMap(x => x.data || []), lo = "Targets!B" + tgtRow("Target gain, low"), a = "Targets!B" + tgtRow("Calorie advice");
    nutriApply(); nutriApply(); await wait(1200); nutriApply(); render(); await wait(1200); return { lo: q().filter(x => x.range === lo).map(x => x.values[0][0]), adv: q().filter(x => x.range === a).length, now: num(tgt("Target gain, low")) }; })()`);
  check("no signal + double call: one weekly target waits in the queue", r.lo.length === 1 && r.lo[0] === -0.07 && r.now === -0.07 && r.adv === 0, r);
  check("no signal: no errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
